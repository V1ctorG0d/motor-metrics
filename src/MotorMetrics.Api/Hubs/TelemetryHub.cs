using Microsoft.AspNetCore.SignalR;
using MotorMetrics.Api.Contracts;

namespace MotorMetrics.Api.Hubs;

public class TelemetryHub : Hub
{
    public override async Task OnConnectedAsync()
    {
        Console.WriteLine($"[SignalR] Novo painel conectado: {Context.ConnectionId}");
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        Console.WriteLine($"[SignalR] Painel desconectado: {Context.ConnectionId}");
        await base.OnDisconnectedAsync(exception);
    }

    public async Task PublishRawTelemetry(RawSensorPacket packet)
    {
        var enriched = new EnrichedTelemetryFrame(
            RawData: packet,
            EngineStatus: "NOMINAL",
            DynamicRedLineRpm: 6500,
            ActiveAlerts: []
        );

        await Clients.All.SendAsync("ReceiveTelemetry", enriched);
    }

    
}
