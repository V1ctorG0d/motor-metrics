export interface PowertrainData {
  rpm: number;
  speedKmh: number;
  gear: number;
  throttlePositionPercent: number;
  engineOilTempCelsius: number;
  engineOilPressureBar: number;
  coolantTempCelsius: number;
  exhaustGasTempCelsius: number;
  turboBoostBar: number;
  fuelLevelPercent: number;
  instantFuelRateLitersPerHour: number;
}

export interface ChassisData {
  gForceLateral: number;
  gForceLongitudinal: number;
  pitchDegrees: number;
  rollDegrees: number;
  airBrakePrimaryBar: number;
}

export interface ElectricalData {
  batteryVoltage: number;
  batteryStateOfChargePercent: number;
  dpfSootLevelPercent: number;
}

export interface RawSensorPacket {
  timestampUtc: string;
  powertrain: PowertrainData;
  chassis: ChassisData;
  electrical: ElectricalData;
}

export type EngineStatus = 'NOMINAL' | 'WARNING' | 'CRITICAL';

export interface EnrichedTelemetryFrame {
  rawData: RawSensorPacket;
  engineStatus: EngineStatus;
  dynamicRedlineRpm: number;
  activeAlerts: string[];
}

export interface VehicleState {
  driveMode: string;
  differentialLocks: {
    front: boolean;
    center: boolean;
    rear: boolean;
  };
  peaks: {
    peakLateralG: number;
    peakLongitudinalG: number;
    peakTurboBar: number;
  };
}