using Microsoft.AspNetCore.SignalR;
using MotorMetrics.Api.Contracts;
using MotorMetrics.Api.Endpoints;
using MotorMetrics.Api.Hubs;
using MotorMetrics.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSignalR();
builder.Services.AddOpenApi();
builder.Services.AddSingleton<TelemetryProcessor>();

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

app.MapTelemetryEndpoints();
app.MapVehicleEndpoints();
app.MapDiagnosticsEndpoints();

app.Run();