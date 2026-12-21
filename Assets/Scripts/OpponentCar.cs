using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public class OpponentCar : MonoBehaviour
{
    [Header("Car Engine")]
    public float movingSpeed;
    public float turningSpeed = 95f;
    public float breakSpeed = 3.5f;
    public float acceleration = 8f;

    private Rigidbody cachedBody;
    private float currentSpeed;
    private float nextStuckSample;
    private float recoveryUntil;
    private Vector3 stuckSamplePosition;
    private Vector3 cachedAvoidance;
    private int avoidanceTick;

    [Header("Destination Var")]
    public Vector3 destination;
    public bool destinationReached;

private void Start()
    {
        cachedBody = GetComponent<Rigidbody>();
        if (cachedBody != null) cachedBody.isKinematic = true;
        stuckSamplePosition = transform.position;
        nextStuckSample = Time.time + 2f;
        currentSpeed = 0f;
        avoidanceTick = Mathf.Abs(GetInstanceID()) % 3;
    }

private void FixedUpdate()
    {
        Drive();
    }

public void Drive()
    {
        Vector3 toTarget = destination - transform.position;
        toTarget.y = 0f;
        float distSq = toTarget.sqrMagnitude;
        float reachThresh = Mathf.Max(1.5f, breakSpeed);
        if (distSq <= reachThresh * reachThresh)
        {
            destinationReached = true;
            return;
        }

        destinationReached = false;
        if (Time.time >= nextStuckSample)
        {
            if (movingSpeed > 0.1f && (transform.position - stuckSamplePosition).sqrMagnitude < 0.04f)
                recoveryUntil = Time.time + 1.1f;
            stuckSamplePosition = transform.position;
            nextStuckSample = Time.time + 2f;
        }

        if (Time.time < recoveryUntil)
        {
            Quaternion recoveryTurn = Quaternion.Euler(0f, 95f * Time.fixedDeltaTime, 0f) * transform.rotation;
            MoveRotation(recoveryTurn);
            MovePosition(transform.position - transform.forward * Mathf.Max(2f, movingSpeed * 0.55f) * Time.fixedDeltaTime);
            return;
        }

        Vector3 desiredDirection = toTarget / Mathf.Sqrt(distSq);
        if ((avoidanceTick++ % 3) == 0)
        {
            cachedAvoidance = Vector3.zero;
            RaycastHit hit;
            Vector3 origin = transform.position + Vector3.up * 0.65f;
            if (Physics.SphereCast(origin, 0.55f, desiredDirection, out hit, 4.5f, Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore) &&
                hit.collider != null && !hit.collider.transform.IsChildOf(transform))
            {
                Vector3 avoid = Vector3.ProjectOnPlane(hit.normal, Vector3.up);
                if (avoid.sqrMagnitude > 0.01f)
                    cachedAvoidance = avoid.normalized * Mathf.Clamp(3.5f / Mathf.Max(0.5f, hit.distance), 0.45f, 1.8f);
            }
        }
        if (cachedAvoidance.sqrMagnitude > 0.001f)
            desiredDirection = (desiredDirection + cachedAvoidance).normalized;

        float turnAngle = Vector3.Angle(transform.forward, desiredDirection);
        float targetSpeed = movingSpeed * Mathf.Lerp(1f, 0.62f, Mathf.Clamp01(turnAngle / 100f));
        currentSpeed = Mathf.MoveTowards(currentSpeed, targetSpeed, acceleration * Time.fixedDeltaTime);
        Quaternion targetRotation = Quaternion.LookRotation(desiredDirection, Vector3.up);
        MoveRotation(Quaternion.RotateTowards(transform.rotation, targetRotation, turningSpeed * Time.fixedDeltaTime));
        MovePosition(transform.position + transform.forward * currentSpeed * Time.fixedDeltaTime);
    }

    private void MovePosition(Vector3 position)
    {
        if (cachedBody != null) cachedBody.MovePosition(position);
        else transform.position = position;
    }

    private void MoveRotation(Quaternion rotation)
    {
        if (cachedBody != null) cachedBody.MoveRotation(rotation);
        else transform.rotation = rotation;
    }

    public void LocateDestination(Vector3 destination)
    {
        this.destination = destination;
        destinationReached = false;
    }
}