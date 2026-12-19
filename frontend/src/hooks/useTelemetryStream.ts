import { useCallback, useEffect, useRef, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import type { EnrichedTelemetryFrame, VehicleState } from '../types/telemetry';

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5204';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface AlertLogEntry {
  id: string;
  time: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  message: string;
}

export function useTelemetryStream() {
  const [frame, setFrame] = useState<EnrichedTelemetryFrame | null>(null);
  const [history, setHistory] = useState<EnrichedTelemetryFrame[]>([]);
  const [alertLog, setAlertLog] = useState<AlertLogEntry[]>([]);
  const [vehicleState, setVehicleState] = useState<VehicleState | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [commandError, setCommandError] = useState<string | null>(null);

  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const lastAlertsRef = useRef<string>('');

  const refreshVehicleState = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/api/v1/vehicle/state`);
    if (res.ok) {
      const data: VehicleState = await res.json();
      setVehicleState(data);
    }
  }, []);

  const pushAlerts = useCallback((alerts: string[]) => {
    const signature = alerts.join('|');
    if (!alerts.length || signature === lastAlertsRef.current) return;
    lastAlertsRef.current = signature;

    const now = new Date().toLocaleTimeString('pt-BR', { hour12: false });
    const newEntries: AlertLogEntry[] = alerts.map((msg, idx) => ({
      id: `${Date.now()}-${idx}`,
      time: now,
      severity: msg.startsWith('CRITICAL') ? 'CRITICAL' : msg.startsWith('WARNING') ? 'WARNING' : 'INFO',
      message: msg,
    }));

    setAlertLog((prev) => [...newEntries, ...prev].slice(0, 30));
  }, []);

  useEffect(() => {
    let disposed = false;

    fetch(`${API_BASE_URL}/api/v1/telemetry/latest`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: EnrichedTelemetryFrame | null) => {
        if (!disposed && data) {
          setFrame(data);
          pushAlerts(data.activeAlerts);
        }
      })
      .catch(() => {});

    refreshVehicleState().catch(() => {});

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${API_BASE_URL}/hubs/telemetry`)
      .withAutomaticReconnect([0, 1000, 3000, 5000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    connectionRef.current = connection;

    connection.on('ReceiveTelemetryFrame', (incoming: EnrichedTelemetryFrame) => {
      if (disposed) return;
      setFrame(incoming);
      setHistory((prev) => [...prev.slice(-59), incoming]);
      pushAlerts(incoming.activeAlerts);
    });

    connection.onreconnecting(() => !disposed && setConnectionState('reconnecting'));
    connection.onreconnected(() => {
      if (disposed) return;
      setConnectionState('connected');
      refreshVehicleState().catch(() => {});
    });
    connection.onclose(() => !disposed && setConnectionState('disconnected'));

    connection
      .start()
      .then(() => {
        if (!disposed) {
          setConnectionState('connected');
          setAlertLog((prev) => [
            {
              id: `sys-${Date.now()}`,
              time: new Date().toLocaleTimeString('pt-BR', { hour12: false }),
              severity: 'INFO',
              message: 'SignalR Telemetry stream sincronizado.',
            },
            ...prev,
          ]);
        }
      })
      .catch(() => !disposed && setConnectionState('disconnected'));

    return () => {
      disposed = true;
      connection.stop().catch(() => {});
    };
  }, [pushAlerts, refreshVehicleState]);

  const sendCommand = useCallback(
    async (path: string, body?: unknown) => {
      setCommandError(null);
      const res = await fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = payload.error ?? 'Comando rejeitado pela API.';
        setCommandError(msg);
        return false;
      }

      await refreshVehicleState();
      return true;
    },
    [refreshVehicleState]
  );

  const setDriveMode = useCallback(
    (mode: string) => sendCommand('/api/v1/vehicle/drive-mode', { mode }),
    [sendCommand]
  );

  const setDiffLock = useCallback(
    (axle: 'FRONT' | 'CENTER' | 'REAR', locked: boolean) =>
      sendCommand('/api/v1/vehicle/differential-lock', { axle, locked }),
    [sendCommand]
  );

  const resetPeakHold = useCallback(
    () => sendCommand('/api/v1/vehicle/peak-hold/reset'),
    [sendCommand]
  );

  return {
    frame,
    history,
    alertLog,
    vehicleState,
    connectionState,
    commandError,
    setDriveMode,
    setDiffLock,
    resetPeakHold,
    refreshVehicleState,
  };
}