using Microsoft.AspNetCore.SignalR;
using MotorMetrics.Api.Contracts;
using MotorMetrics.Api.Hubs;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSignalR();

builder.Services.AddOpenApi();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowDashboardFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:5173")
               .AllowAnyHeader()
               .AllowAnyMethod()
               .AllowCredentials();
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("AllowDashboardFrontend");

app.MapHub<TelemetryHub>("/hubs/telemetry");

EnrichedTelemetryFrame? latestFrame = null;

app.MapGet("/api/v1/health", () => Results.Ok(new
{
    Service = "MotorMetrics API",
    Status = "Online",
    Timestamp = DateTime.UtcNow
}));

app.MapPost("/api/v1/telemetry/ingest", async (
    RawSensorPacket packet,
    IHubContext<TelemetryHub> hubContext) =>
{
    var alerts = new List<string>();
    if (packet.Powertrain.CoolantTempCelsius > 110)
        alerts.Add("CRITICAL: Temperatura da água acima de 110ºC!");

    var status = alerts.Count > 0 ? "CRITICAL" : "NOMINAL";
    var redLine = packet.Powertrain.EngineOilTempCelsius < 60 ? 4500 : 6500;

    latestFrame = new EnrichedTelemetryFrame(
        RawData: packet,
        EngineStatus: status,
        DynamicRedLineRpm: redLine,
        ActiveAlerts: alerts
    );

    await hubContext.Clients.All.SendAsync("ReceiveTelemetryFrame", latestFrame);

    return Results.Accepted();
});

app.MapGet("/api/v1/telemetry/latest", () =>
{
    return latestFrame is not null
        ? Results.Ok(latestFrame)
        : Results.NoContent();
});

app.Run();