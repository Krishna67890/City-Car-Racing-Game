using UnityEngine;
using TMPro;

public class RacerNamesManager : MonoBehaviour
{
    [System.Serializable]
    public struct RacerInfo
    {
        public string driverName;
        public string carModel;
        public int carNumber;
    }

    public static RacerNamesManager Instance;

    public RacerInfo[] racers = new RacerInfo[]
    {
        new RacerInfo { driverName = "Krishna Patil", carModel = "Player Car (Fury/Megan)", carNumber = 1 },
        new RacerInfo { driverName = "Krutika Sonawne", carModel = "Opponent 1 (Diesel)", carNumber = 2 },
        new RacerInfo { driverName = "Girish Sonar", carModel = "Opponent 2 (Lagoon)", carNumber = 3 },
        new RacerInfo { driverName = "Arti Shinde", carModel = "Opponent 3 (Zegato)", carNumber = 4 }
    };

    [Header("UI Display")]
    public TextMeshProUGUI racerListText;

    private void Awake()
    {
        if (Instance == null)
        {
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }
        else
        {
            Destroy(gameObject);
        }
    }

    private void Start()
    {
        UpdateRacerUI();
    }

    public void UpdateRacerUI()
    {
        if (racerListText == null)
        {
            GameObject textObj = GameObject.Find("RacerListText");
            if (textObj != null)
            {
                racerListText = textObj.GetComponent<TextMeshProUGUI>();
            }
        }

        if (racerListText != null)
        {
            string info = "=== TRIAL MATCH RACER LINEUP ===\n";
            foreach (var racer in racers)
            {
                info += $"{racer.carNumber}_car) {racer.driverName} [{racer.carModel}]\n";
            }
            racerListText.text = info;
        }
    }

    public string GetRacerName(int index)
    {
        if (index >= 0 && index < racers.Length)
        {
            return $"{racers[index].carNumber}_car) {racers[index].driverName}";
        }
        return "Unknown Racer";
    }
}
