using UnityEngine;
using UnityEngine.SceneManagement;
using TMPro;

public class GarageManager : MonoBehaviour
{
    [System.Serializable]
    public class GarageCar
    {
        public string carName;
        public string driverName;
        public string carStats;
    }

    [Header("Advanced Garage Car Selection")]
    public GarageCar[] garageCars = new GarageCar[]
    {
        new GarageCar { carName = "Fury / Megan", driverName = "1_car) Krishna Patil (Player)", carStats = "Speed: 95 | Handling: 90 | Braking: 85" },
        new GarageCar { carName = "Diesel", driverName = "2_car) Krutika Sonawne", carStats = "Speed: 88 | Handling: 85 | Braking: 90" },
        new GarageCar { carName = "Lagoon", driverName = "3_car) Girish Sonar", carStats = "Speed: 90 | Handling: 88 | Braking: 88" },
        new GarageCar { carName = "Zegato", driverName = "4_car) Arti Shinde", carStats = "Speed: 92 | Handling: 91 | Braking: 87" },
        new GarageCar { carName = "Caravan", driverName = "Caravan Racer", carStats = "Speed: 75 | Handling: 70 | Braking: 95" },
        new GarageCar { carName = "Thunder", driverName = "Thunder Racer", carStats = "Speed: 96 | Handling: 87 | Braking: 85" },
        new GarageCar { carName = "Stranger", driverName = "Stranger Racer", carStats = "Speed: 89 | Handling: 89 | Braking: 89" }
    };

    private int currentIndex = 0;

    [Header("UI Elements")]
    public TextMeshProUGUI carTitleText;
    public TextMeshProUGUI driverTitleText;
    public TextMeshProUGUI carStatsText;

    [Header("Scene Names")]
    public string dayScene = "scene_day";
    public string nightScene = "scene_night";
    public string welcomeScene = "WelcomeScene";

    private void Start()
    {
        currentIndex = PlayerPrefs.GetInt("SelectedCarIndex", 0);
        UpdateGarageDisplay();
    }

    public void NextCar()
    {
        currentIndex = (currentIndex + 1) % garageCars.Length;
        UpdateGarageDisplay();
    }

    public void PreviousCar()
    {
        currentIndex = (currentIndex - 1 + garageCars.Length) % garageCars.Length;
        UpdateGarageDisplay();
    }

    private void UpdateGarageDisplay()
    {
        PlayerPrefs.SetInt("SelectedCarIndex", currentIndex);
        PlayerPrefs.Save();

        if (carTitleText != null)
        {
            carTitleText.text = $"Car: {garageCars[currentIndex].carName} ({currentIndex + 1}/{garageCars.Length})";
        }

        if (driverTitleText != null)
        {
            driverTitleText.text = $"Driver: {garageCars[currentIndex].driverName}";
        }

        if (carStatsText != null)
        {
            carStatsText.text = garageCars[currentIndex].carStats;
        }
    }

    public void PlayDayCityMatch()
    {
        PlayerPrefs.SetInt("SelectedCarIndex", currentIndex);
        SceneManager.LoadScene(dayScene);
    }

    public void PlayNightCityMatch()
    {
        PlayerPrefs.SetInt("SelectedCarIndex", currentIndex);
        SceneManager.LoadScene(nightScene);
    }

    public void BackToWelcome()
    {
        SceneManager.LoadScene(welcomeScene);
    }
}
