namespace MotorMetrics.Api.Contracts;

public record RawSensorPacket(
    DateTime TimestampUtc,
    PowertrainData Powertrain,
    ChassisData Chassis,
    ElectricalData Electrical
);

public record PowertrainData(
    int Rpm,
    double SpeedKmh,
    int Gear,
    double ThrottlePositionPercent,
    double EngineOilTempCelsius,
    double EngineOilPressureBar,
    double CoolantTempCelsius,
    double ExhaustGasTempCelsius,
    double TurboBoostBar,
    double FuelLevelPercent,
    double instantFuelRateLitersPerHour
);

public record ChassisData(
    double GForceLateral,
    double GForceLongitudinal,
    double PitchDegress,
    double RollDegress,
    double AirBrakePrimaryBar
);

public record ElectricalData(
    double BatteryVoltage,
    double BatteryStateOfChargePercent,
    double DpfSootLevelPercent
);

public record EnrichedTelemetryFrame(
    RawSensorPacket RawData,
    string EngineStatus,
    int DynamicRedLineRpm,
    List<string> ActiveAlerts
);