using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEditor;

public class WaypointManagerWindow : EditorWindow
{
    [MenuItem("Waypoint/Waypoints Editor Tools")]
    public static void ShowWindow()
    {
        GetWindow<WaypointManagerWindow>("Waypoint Editor Tools");
    }

    public Transform waypointOrigin;

    private void OnGUI()
    {
        SerializedObject obj = new SerializedObject(this);

        EditorGUILayout.PropertyField(
            obj.FindProperty("waypointOrigin")
        );

        if (waypointOrigin == null)
        {
            EditorGUILayout.HelpBox(
                "Please assign a waypoint origin transform.",
                MessageType.Warning
            );
        }
        else
        {
            EditorGUILayout.BeginVertical("box");

            CreateButtons();

            EditorGUILayout.EndVertical();
        }

        obj.ApplyModifiedProperties();
    }

    private void CreateButtons()
    {
        if (GUILayout.Button("Create Waypoint"))
        {
            CreateWaypoint();
        }
    }

    void CreateWaypoint()
    {
        GameObject newWaypoint = new GameObject(
            "Waypoint " + waypointOrigin.childCount,
            typeof(Waypoint)
        );

        newWaypoint.transform.SetParent(
            waypointOrigin,
            false
        );

        Waypoint waypoint =
            newWaypoint.GetComponent<Waypoint>();

        if (waypointOrigin.childCount > 1)
        {
            waypoint.previousWaypoint =
                waypointOrigin
                    .GetChild(waypointOrigin.childCount - 2)
                    .GetComponent<Waypoint>();

            waypoint.previousWaypoint.nextWaypoint =
                waypoint;

            waypoint.transform.position =
                waypoint.previousWaypoint.transform.position +
                Vector3.forward * 5f;

            waypoint.transform.forward =
                waypoint.previousWaypoint.transform.forward;
        }

        Selection.activeGameObject =
            waypoint.gameObject;
    }
}