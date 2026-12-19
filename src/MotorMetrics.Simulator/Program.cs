using System.Net.Http.Json;
using MotorMetrics.Simulator.Contracts;

// Troque a porta para a mesma em que a MotorMetrics.Api está rodando
const string baseUrl = "http://localhost:5204";
const string ingestUrl = $"{baseUrl}/api/v1/telemetry/ingest";

using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };

Console.WriteLine($"[Simulator] Enviando telemetria para {ingestUrl} (Ctrl+C para parar)");

using var cts = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) =>
{
    e.Cancel = true;
    cts.Cancel();
};

double speed = 0;
double oilTemp = 48;      // Começa frio para testar o DynamicRedline (4500 RPM)
double coolantTemp = 72;
double fuel = 82;
double dpf = 20;
int tick = 0;

while (!cts.Token.IsCancellationRequested)
{
    tick++;

    // Simula aceleração em ciclos e desaceleração
    bool accelerating = (tick % 30) < 20;
    speed = accelerating ? Math.Min(135, speed + 4.5) : Math.Max(0, speed - 6.0);

    int gear = speed switch
    {
        < 1 => 0,
        < 25 => 1,
        < 50 => 2,
        < 80 => 3,
        < 110 => 4,
        _ => 5
    };

    double throttle = accelerating ? 78.0 : 5.0;
    int rpm = gear == 0
        ? 850
        : (int)Math.Clamp(1400 + (speed % 28) * 145 + (accelerating ? 700 : -300), 900, 6800);

    oilTemp = Math.Min(118, oilTemp + 0.35);
    coolantTemp = (tick % 65) is >= 55 and <= 62
        ? 108.0 // Injeta pico crítico temporário para testar alertas
        : Math.Clamp(coolantTemp + (accelerating ? 0.25 : -0.15), 70, 102);

    double oilPressure = rpm < 1000 ? 1.8 : Math.Min(6.2, 2.2 + rpm / 1800.0);
    double turbo = accelerating ? Math.Round(0.4 + (throttle / 100.0) * 1.6, 2) : 0.1;
    double fuelRate = gear == 0 ? 1.4 : Math.Round(6.0 + throttle * 0.28, 1);
    fuel = Math.Max(0, fuel - fuelRate / 3600.0);
    dpf = Math.Min(95, dpf + 0.05);

    var packet = new RawSensorPacket(
        TimestampUtc: DateTime.UtcNow,
        Powertrain: new PowertrainData(
            Rpm: rpm,
            SpeedKmh: Math.Round(speed, 1),
            Gear: gear,
            ThrottlePositionPercent: throttle,
            EngineOilTempCelsius: Math.Round(oilTemp, 1),
            EngineOilPressureBar: Math.Round(oilPressure, 2),
            CoolantTempCelsius: Math.Round(coolantTemp, 1),
            ExhaustGasTempCelsius: Math.Round(380 + throttle * 3.8, 0),
            TurboBoostBar: turbo,
            FuelLevelPercent: Math.Round(fuel, 2),
            InstantFuelRateLitersPerHour: fuelRate
        ),
        Chassis: new ChassisData(
            GForceLateral: Math.Round(Math.Sin(tick * 0.25) * 0.45, 2),
            GForceLongitudinal: accelerating ? 0.38 : -0.52,
            PitchDegrees: accelerating ? 2.5 : -3.1,
            RollDegrees: Math.Round(Math.Cos(tick * 0.25) * 4.0, 1),
            AirBrakePrimaryBar: Math.Round(8.3 - (accelerating ? 0 : 0.3), 1)
        ),
        Electrical: new ElectricalData(
            BatteryVoltage: 28.1,
            BatteryStateOfChargePercent: 91.0,
            DpfSootLevelPercent: Math.Round(dpf, 1)
        )
    );

    try
    {
        var response = await http.PostAsJsonAsync(ingestUrl, packet, cts.Token);
        Console.WriteLine($"[#{tick:000}] {(int)response.StatusCode} | {packet.Powertrain.SpeedKmh,5:F1} km/h | {packet.Powertrain.Rpm,4} RPM | Óleo {packet.Powertrain.EngineOilTempCelsius,5:F1}°C | Água {packet.Powertrain.CoolantTempCelsius,5:F1}°C");
    }
    catch (Exception ex) when (!cts.Token.IsCancellationRequested)
    {
        Console.WriteLine($"[#{tick:000}] Falha ao enviar: {ex.Message}");
    }

    await Task.Delay(500, cts.Token); // 2 Hz (ajuste para 100ms se quiser 10 Hz)
}