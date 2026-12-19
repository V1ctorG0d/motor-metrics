namespace MotorMetrics.Simulator.Contracts;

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
    double InstantFuelRateLitersPerHour
);

public record ChassisData(
    double GForceLateral,
    double GForceLongitudinal,
    double PitchDegrees,
    double RollDegrees,
    double AirBrakePrimaryBar
);

public record ElectricalData(
    double BatteryVoltage,
    double BatteryStateOfChargePercent,
    double DpfSootLevelPercent
);