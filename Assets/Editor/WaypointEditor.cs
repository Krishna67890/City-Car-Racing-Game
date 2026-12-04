using System.Collections;
using System.Collections.Generic;
using UnityEditor;
using UnityEngine;

[InitializeOnLoad]
public class WaypointEditor
{
    [DrawGizmo(GizmoType.NonSelected | GizmoType.Selected | GizmoType.Pickable)]
    public static void OnDrawSceneGizmos(Waypoint waypoint, GizmoType gizmoType)
    {
        // Waypoint color
        if ((gizmoType & GizmoType.Selected) != 0)
        {
            Gizmos.color = Color.blue;
        }
        else
        {
            Gizmos.color = Color.blue * 0.5f;
        }

        // Draw waypoint sphere
        Gizmos.DrawSphere(
            waypoint.transform.position,
            0.5f
        );

        Gizmos.color = Color.white;

        // Draw waypoint width
        Gizmos.DrawLine(
            waypoint.transform.position +
                (waypoint.transform.right * waypoint.waypointWidth / 2f),

            waypoint.transform.position -
                (waypoint.transform.right * waypoint.waypointWidth / 2f)
        );

        // Previous waypoint
        if (waypoint.previousWaypoint != null)
        {
            Gizmos.color = Color.red;

            Vector3 offset =
                waypoint.transform.right *
                waypoint.waypointWidth / 2f;

            Vector3 offsetTo =
                waypoint.previousWaypoint.transform.right *
                waypoint.previousWaypoint.waypointWidth / 2f;

            Gizmos.DrawLine(
                waypoint.transform.position + offset,
                waypoint.previousWaypoint.transform.position + offsetTo
            );
        }

        // Next waypoint
        if (waypoint.nextWaypoint != null)
        {
            Gizmos.color = Color.green;

            Vector3 offset =
                waypoint.transform.right *
                waypoint.waypointWidth / 2f;

            Vector3 offsetTo =
                waypoint.nextWaypoint.transform.right *
                waypoint.nextWaypoint.waypointWidth / 2f;

            Gizmos.DrawLine(
                waypoint.transform.position + offset,
                waypoint.nextWaypoint.transform.position + offsetTo
            );
        }
    }
}