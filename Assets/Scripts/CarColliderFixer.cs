using UnityEngine;

public class CarColliderFixer : MonoBehaviour
{
    [Header("Auto Fix Colliders & Rigidbody")]
    public bool isPlayerCar = false;
    public bool isOpponentCar = false;

    private void Awake()
    {
        EnsureColliderAndRigidbody();
    }

    private void EnsureColliderAndRigidbody()
    {
        // 1. Ensure Rigidbody exists
        Rigidbody rb = GetComponent<Rigidbody>();
        if (rb == null)
        {
            rb = gameObject.AddComponent<Rigidbody>();
            rb.mass = 1500f;
            rb.linearDamping = 0.5f;
            rb.angularDamping = 1f;
            if (isOpponentCar)
            {
                rb.useGravity = true;
                rb.isKinematic = false;
            }
        }

        // 2. Ensure Collider exists on root or child
        Collider col = GetComponent<Collider>();
        if (col == null)
        {
            BoxCollider boxCol = gameObject.AddComponent<BoxCollider>();
            // Set reasonable default size if needed
            boxCol.size = new Vector3(2f, 1.5f, 4.5f);
            boxCol.center = new Vector3(0f, 0.75f, 0f);
        }

        // 3. Ensure Tags
        if (isPlayerCar)
        {
            gameObject.tag = "Player";
        }
        else if (isOpponentCar)
        {
            gameObject.tag = "Opponent";
        }

        Debug.Log("CarColliderFixer applied to: " + gameObject.name);
    }
}
