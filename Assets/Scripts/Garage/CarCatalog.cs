using UnityEngine;

/// <summary>
/// Single catalog of the garage cars and the four predefined drivers.
/// Order and stat values match the arrays the existing race flow (CityCarGameFlow) uses, and every car lives in
/// Resources/CityCars/&lt;Id&gt;.prefab, so the car selected in the garage is the car used in the race.
/// </summary>
public static class CarCatalog
{
    public class Car
    {
        public string id;            // prefab name under Resources/CityCars
        public string displayName;
        public string tagline;
        public int speed;            // 0-100 ratings, same values the race scene uses for acceleration / steering
        public int acceleration;
        public int handling;
        public int braking;

        public int Overall => Mathf.RoundToInt((speed + acceleration + handling + braking) / 4f);
        public string ClassLetter => Overall >= 91 ? "S" : Overall >= 87 ? "A" : Overall >= 80 ? "B" : "C";
        public string ResourcePath => "CityCars/" + id;
    }

    public static readonly string[] DriverNames = { "Krishna Patil", "Krutika Sonawne", "Girish Sonar", "Arti Shinde" };

    private static readonly Car[] cars =
    {
        new Car { id = "Fury",     displayName = "FURY",     tagline = "Balanced all-rounder with sharp turn-in",   speed = 95, acceleration = 91, handling = 90, braking = 85 },
        new Car { id = "Diesel",   displayName = "DIESEL",   tagline = "Stable and planted, brakes late",           speed = 88, acceleration = 86, handling = 85, braking = 90 },
        new Car { id = "Lagoon",   displayName = "LAGOON",   tagline = "Smooth, predictable, fast through corners", speed = 90, acceleration = 89, handling = 88, braking = 88 },
        new Car { id = "Zegato",   displayName = "ZEGATO",   tagline = "Agile street racer with great grip",        speed = 92, acceleration = 90, handling = 91, braking = 87 },
        new Car { id = "Megan",    displayName = "MEGAN",    tagline = "Forgiving city cruiser with strong brakes", speed = 75, acceleration = 75, handling = 70, braking = 95 },
        new Car { id = "Thunder",  displayName = "THUNDER",  tagline = "Top speed and raw acceleration",            speed = 96, acceleration = 96, handling = 87, braking = 85 },
        new Car { id = "Stranger", displayName = "STRANGER", tagline = "Even stats, no weak spots",                 speed = 89, acceleration = 88, handling = 89, braking = 89 },
        new Car { id = "Caravan",  displayName = "CARAVAN",  tagline = "Heavy and steady, very hard to spin",       speed = 75, acceleration = 70, handling = 72, braking = 95 },
    };

    public static int Count => cars.Length;

    public static Car Get(int index)
    {
        return cars[Mathf.Clamp(index, 0, cars.Length - 1)];
    }
}
