using MotorMetrics.Api.Services;

namespace MotorMetrics.Api.Endpoints;

public record DtcReportRequest(string Code);

public static class DiagnosticsEndpoints
{
    public static void MapDiagnosticsEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/v1/diagnostics").WithTags("Diagnostics");

        group.MapGet("/dtcs", (TelemetryProcessor processor) =>
            Results.Ok(new { ActiveDtcs = processor.ActiveDtcs }));

        group.MapPost("/dtcs/report", (DtcReportRequest request, TelemetryProcessor processor) =>
        {
            processor.ReportDtc(request.Code);
            return Results.Ok(new
            {
                Message = $"DTC {request.Code} registrado",
                ActiveDtcs = processor.ActiveDtcs
            });
        });

        group.MapDelete("/dtcs", (TelemetryProcessor processor) =>
        {
            processor.ClearDtcs();
            return Results.Ok(new { Message = "Códigos DTC limpos." });
        });

    } 
}