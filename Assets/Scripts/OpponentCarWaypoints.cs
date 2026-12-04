using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public class OpponentCarWaypoints : MonoBehaviour
{
    [Header("Opponent Car")]
    public OpponentCar OpponentCar;
    public Waypoint currentWaypoint;

private Waypoint routeStart;
    public int WaypointCount { get; private set; }
    public int PassedWaypoints { get; private set; }

private void Start()
    {
        if (OpponentCar == null || currentWaypoint == null) return;
        routeStart = currentWaypoint;
        var visited = new HashSet<Waypoint>();
        Waypoint node = routeStart;
        while (node != null && visited.Add(node) && visited.Count < 512) node = node.nextWaypoint;
        WaypointCount = visited.Count;
        OpponentCar.LocateDestination(currentWaypoint.GetPosition());
    }

private void Update()
    {
        if (OpponentCar == null || !OpponentCar.destinationReached) return;
        PassedWaypoints++;
        if (currentWaypoint.nextWaypoint != null) currentWaypoint = currentWaypoint.nextWaypoint;
        else currentWaypoint = routeStart;
        if (currentWaypoint != null) OpponentCar.LocateDestination(currentWaypoint.GetPosition());
    }
}