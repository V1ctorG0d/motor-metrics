using Microsoft.AspNetCore.SignalR;
using MotorMetrics.Api.Contracts;
using MotorMetrics.Api.Hubs;
using MotorMetrics.Api.Services;

namespace MotorMetrics.Api.Endpoints;

public static class TelemetryEndpoints
{
    public static void MapTelemetryEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Telemetry");
        group.MapGet("/health", () => Results.Ok(new
        {
            Service = "MotorMetrics API",
            Status = "Online",
            Timestamp = DateTime.UtcNow

        }));

        group.MapGet("/telemetry/latest", (TelemetryProcessor processor) => 
            processor.LatestFrame is not null
                ? Results.Ok(processor.LatestFrame)
                : Results.NoContent()
        );

        group.MapPost("/telemetry/ingest", async(
            RawSensorPacket packet,
            TelemetryProcessor processor,
            IHubContext<TelemetryHub> hubContext) =>
        {
            var enriched = processor.Process(packet);
            await hubContext.Clients.All.SendAsync("ReceiveTelemetryFrame", enriched);
            return Results.Accepted();
        });
    }
}
