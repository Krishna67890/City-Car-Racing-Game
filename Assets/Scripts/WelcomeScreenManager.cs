using UnityEngine;
using UnityEngine.SceneManagement;
using TMPro;

public class WelcomeScreenManager : MonoBehaviour
{
    [Header("Welcome UI Text Elements")]
    public TextMeshProUGUI welcomeTitleText;
    public TextMeshProUGUI authorCreditText;
    public TextMeshProUGUI realNameText;

    [Header("Next Scene")]
    public string garageSceneName = "Garage";

    private void Start()
    {
        SetupWelcomeText();
    }

    private void SetupWelcomeText()
    {
        if (welcomeTitleText != null)
        {
            welcomeTitleText.text = "WELCOME TO CITY CAR RACING GAME";
        }

        if (authorCreditText != null)
        {
            authorCreditText.text = "Made By Krishna Patil Rajput";
        }

        if (realNameText != null)
        {
            realNameText.text = "Real Name: Krishna Ajaysing Patil";
        }
    }

    public void OnEnterGarageClicked()
    {
        Debug.Log("Entering Garage...");
        SceneManager.LoadScene(garageSceneName);
    }
}
