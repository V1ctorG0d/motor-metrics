using MotorMetrics.Api.Services;

namespace MotorMetrics.Api.Endpoints;

public record DriveModeRequest(string Mode);
public record DiffLockRequest(string Axle, bool Locked);

public static class VehicleEndpoints
{
    public static void MapVehicleEndpoints(this WebApplication app) 
    {
        var group = app.MapGroup("api/v1/vehicle").WithTags("Vehicle");

        group.MapGet("state", (TelemetryProcessor processor) => Results.Ok(new
        {
            processor.DriveMode,
            DifferentialLocks = new
            {
                Front = processor.FrontDiffLocked,
                Center = processor.CenterDiffLocked,
                Rear = processor.RearDiffLocked
            },
            Peaks = new
            {
                processor.PeakLateralG,
                processor.PeakLongitudinalG,
                processor.PeakTurboBar
            }
        }));

        group.MapPost("/differential-lock", (DiffLockRequest request, TelemetryProcessor processor) =>
        {
            double currentSpeed = processor.LatestFrame?.RawData.Powertrain.SpeedKmh ?? 0.0;
            var (ok, message) = processor.SetDiffLock(request.Axle, request.Locked, currentSpeed);

            return ok
                ? Results.Ok(new { Message = message })
                : Results.BadRequest(new { Error = message });
        });

        group.MapPost("/peak-hold/reset", (TelemetryProcessor processor) =>
        {
            processor.ResetPeakHold();
            return Results.Ok(new { Message = "Valores de Peak Hold resetados." });
        });
    }
}
