using MotorMetrics.Api.Contracts;

namespace MotorMetrics.Api.Services;

public class TelemetryProcessor
{
    public string DriveMode { get; private set; } = "NORMAL";
    public bool FrontDiffLocked { get; private set; } = false;
    public bool CenterDiffLocked { get; private set; } = false;
    public bool RearDiffLocked { get; private set; } = false;

    public double PeakLateralG { get; private set; } = 0.0;
    public double PeakLongitudinalG { get; private set; } = 0.0;
    public double PeakTurboBar { get; private set; } = 0.0;

    public List<string> ActiveDtcs { get; } = [];
    public EnrichedTelemetryFrame? LatestFrame { get; private set; }

    private static string PromoteStatus(string current, string candidate)
    {
        if (current == "CRITICAL" || candidate == "CRITICAL")
            return "CRITICAL";
        if (current == "WARNING" || candidate == "WARNING")
            return "WARNING";
        return "NOMINAL";
    }

    public void ReportDtc(string code)
    {
        var normalized = code.Trim().ToUpperInvariant();
        if (!string.IsNullOrWhiteSpace(normalized) && !ActiveDtcs.Contains(normalized))
            ActiveDtcs.Add(normalized);
    }

    public void ResetPeakHold()
    {
        PeakLateralG = 0.0;
        PeakLongitudinalG = 0.0;
        PeakTurboBar = 0.0;
    }

    public void ClearDtcs() => ActiveDtcs.Clear();
    public EnrichedTelemetryFrame Process(RawSensorPacket packet)
    {
        var alerts = new List<string>();
        var status = "NOMINAL";

        var pt = packet.Powertrain;
        var ch = packet.Chassis;
        var el = packet.Electrical;



        //Readline dinâmico
        int dynamicReadLine = pt.EngineOilTempCelsius < 60.0 ? 4500 : 6500;
        if (pt.Rpm > dynamicReadLine)
        {
            alerts.Add($"WARNING: Rotação ({pt.Rpm} RPM) acima do limite atual ({dynamicReadLine} RPM)!");
            status = PromoteStatus(status, "WARNING");
        }

        //Temperatura da água (arrefecimento)
        if (pt.CoolantTempCelsius > 105.0)
        {
            alerts.Add($"CRITICAL: Temperatura da água critica ({pt.CoolantTempCelsius}ºC)!");
            status = PromoteStatus(status, "CRITICAL");
        }
        else if (pt.CoolantTempCelsius > 98.0)
        {
            alerts.Add($"WARNING: Temperatura da água elevada ({pt.CoolantTempCelsius}ºC)");
            status = PromoteStatus(status, "WARNING");
        }

        //Pressão do óleo com motor em funcionamento
        if (pt.Rpm > 1500 && pt.EngineOilPressureBar < 1.2)
        {
            alerts.Add($"CRITICAL: Pressão do óleo baixa ({pt.EngineOilPressureBar} bar) com motor em {pt.Rpm} RPM!");
            status = PromoteStatus(status, "CRITICAL");
        }

        //Intertravamento de segurança dos bloqueios de diferencial
        if (pt.SpeedKmh > 30.0 && (FrontDiffLocked || CenterDiffLocked || RearDiffLocked))
        {
            alerts.Add("WARNING: Bloqueio de diferencial ativo acima de 30 km/h!");
            status = PromoteStatus(status, "WARNING");
        }

        //Atualização de picos (Peak Hold)
        if (Math.Abs(ch.GForceLateral) > Math.Abs(PeakLateralG))
            PeakLateralG = ch.GForceLateral;

        if (Math.Abs(ch.GForceLongitudinal) > Math.Abs(PeakLongitudinalG))
            PeakLongitudinalG = ch.GForceLongitudinal;

        if (pt.TurboBoostBar > PeakTurboBar)
            PeakTurboBar = pt.TurboBoostBar;

        //Saturação do filtro DPF
        if (el.DpfSootLevelPercent >= 80.0)
        {
            alerts.Add($"WARNING: Nível de fuligem do DPF em {el.DpfSootLevelPercent}% - verificar regeneração.");
            status = PromoteStatus(status, "WARNING");
        }

        LatestFrame = new EnrichedTelemetryFrame(
            RawData: packet,
            EngineStatus: status,
            DynamicRedLineRpm: dynamicReadLine,
            ActiveAlerts: alerts
        );

        return LatestFrame;
    }

    // Comando enviado pelo Fronted / API
    public (bool Ok, string Message) SetDriveMode(string mode)
    {
        var normalized = mode.Trim().ToUpperInvariant();
        string[] validModes = ["ECO", "NORMAL", "HEAVY_DUTY", "OFF_ROAD", "SPORT"];

        if (!validModes.Contains(normalized))
            return (false, $"Modo invãlido. Use um de: {string.Join(", ", validModes)}");

        DriveMode = normalized;
        return(true, $"Modo de condução alterado para {DriveMode}");
    }

    public (bool Ok, string Message) SetDiffLock(string axle, bool locked, double currentSpeedKmh)
    {
        if (locked && currentSpeedKmh > 30.0)
            return (false, $"Não é seguro acionar bloquio de diferencial a {currentSpeedKmh} km/h (limite: 30 km/h).");
        
        switch (axle.Trim().ToUpperInvariant())
        {
            case "FRONT":
                FrontDiffLocked = locked;
                break;
            case "CENTER":
                CenterDiffLocked = locked;
                break;
            case "REAR":
                RearDiffLocked = locked;
                break;
            default:
                return (false, "Eixo inválido. Use FRONT, CENTER ou REAR.");
        }

        return (true, $"Bloquio {axle.ToUpperInvariant()} definido como {(locked ? "ATIVADO" : "DESATIVADO")}");
    }
}

