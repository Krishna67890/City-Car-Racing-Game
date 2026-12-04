using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public class PlayerCarControler : MonoBehaviour
{
    [Header("Wheels collider")]
    public WheelCollider frontLeftWheelCollider;
    public WheelCollider frontRightWheelCollider;
    public WheelCollider backLeftWheelCollider;
    public WheelCollider backRightWheelCollider;

    [Header("Wheels Transform")]
    public Transform frontLeftWheelTransform;
    public Transform frontRightWheelTransform;
    public Transform backLeftWheelTransform;
    public Transform backRightWheelTransform;

    [Header("Car Engine")]
    public float accelerationForce = 300f;
    public float breakingForce = 3000f;
    public float presentBreakForce = 0f;
    public float presentAcceleration = 0f;

    [Header("Car Steering")]
    public float wheelsTorque = 35f;
    public float presentTurnAngle = 0f;

private void Update()
    {
        SteeringWheels(frontLeftWheelCollider, frontLeftWheelTransform);
        SteeringWheels(frontRightWheelCollider, frontRightWheelTransform);
        SteeringWheels(backLeftWheelCollider, backLeftWheelTransform);
        SteeringWheels(backRightWheelCollider, backRightWheelTransform);
    }

    private Rigidbody vehicleBody;
    private float smoothedSteer;
    [Header("Vehicle Handling")]
    public float maxSpeedKmh = 190f;
    [Range(0.65f, 1.4f)] public float grip = 1f;
    public float steeringResponse = 110f;

    private void Start()
    {
        vehicleBody = GetComponent<Rigidbody>();
        if (vehicleBody != null)
        {
            vehicleBody.centerOfMass = new Vector3(0f, 0.05f, 0f);
            vehicleBody.angularDamping = 0.5f;
        }
        TuneWheel(frontLeftWheelCollider, true);
        TuneWheel(frontRightWheelCollider, true);
        TuneWheel(backLeftWheelCollider, false);
        TuneWheel(backRightWheelCollider, false);
    }

    private void TuneWheel(WheelCollider wheel, bool front)
    {
        if (wheel == null) return;
        wheel.suspensionDistance = Mathf.Clamp(wheel.suspensionDistance, 0.12f, 0.22f);
        JointSpring spring = wheel.suspensionSpring;
        spring.spring = Mathf.Clamp(spring.spring, 28000f, 46000f);
        spring.damper = Mathf.Clamp(spring.damper, 2200f, 5200f);
        spring.targetPosition = 0.52f;
        wheel.suspensionSpring = spring;
        WheelFrictionCurve forward = wheel.forwardFriction;
        forward.stiffness = (front ? 1.05f : 1.12f) * grip;
        wheel.forwardFriction = forward;
        WheelFrictionCurve sideways = wheel.sidewaysFriction;
        sideways.stiffness = (front ? 0.95f : 1.02f) * grip;
        wheel.sidewaysFriction = sideways;
    }

    private float mobileSteer;
    private float mobileThrottle;
    private bool mobileBrake;

    private void SampleMobileTouches()
    {
        mobileSteer = 0f;
        mobileThrottle = 0f;
        mobileBrake = false;
        if (!Application.isMobilePlatform) return;
        int count = Input.touchCount;
        float steerYMax = Screen.height * 0.36f;
        float zoneYMax = Screen.height * 0.34f;
        float steerXMax = Screen.width * 0.46f;
        float brakeXMin = Screen.width * 0.42f;
        float accelXMin = Screen.width * 0.58f;
        for (int i = 0; i < count; i++)
        {
            Vector2 p = Input.GetTouch(i).position;
            if (p.y <= steerYMax && p.x <= steerXMax)
            {
                float touchSteer = Mathf.Clamp((p.x / Screen.width - 0.23f) * 5.5f, -1f, 1f);
                if (Mathf.Abs(touchSteer) > Mathf.Abs(mobileSteer)) mobileSteer = touchSteer;
            }
            if (p.y <= zoneYMax)
            {
                if (p.x >= accelXMin) mobileThrottle = 1f;
                else if (p.x >= brakeXMin && p.x < accelXMin) mobileBrake = true;
            }
        }
    }

    private void FixedUpdate()
    {
        if (frontLeftWheelCollider == null || frontRightWheelCollider == null || backLeftWheelCollider == null || backRightWheelCollider == null) return;
        SampleMobileTouches();
        smoothedSteer = Mathf.MoveTowards(smoothedSteer, ReadSteeringInput(), steeringResponse * Time.fixedDeltaTime / 100f);
        MoveCar();
        CarSteering();
        ApplyBreaks();
    }

private float ReadSteeringInput()
    {
        float value = Input.GetAxis("Horizontal");
        if (Mathf.Abs(mobileSteer) > Mathf.Abs(value)) value = mobileSteer;
        return value;
    }

    private float ReadThrottleInput()
    {
        float value = Input.GetAxis("Vertical");
        if (mobileThrottle > value) value = mobileThrottle;
        return value;
    }

private void MoveCar()
    {
        float throttle = ReadThrottleInput();
        float speed = vehicleBody != null ? vehicleBody.linearVelocity.magnitude * 3.6f : 0f;
        float speedLimit = Mathf.Max(1f, maxSpeedKmh);
        float torqueScale = throttle > 0f ? Mathf.Clamp01((speedLimit - speed) / 24f) : 1f;
        presentAcceleration = accelerationForce * throttle * torqueScale;
        frontLeftWheelCollider.motorTorque = presentAcceleration * 0.25f;
        frontRightWheelCollider.motorTorque = presentAcceleration * 0.25f;
        backLeftWheelCollider.motorTorque = presentAcceleration * 0.25f;
        backRightWheelCollider.motorTorque = presentAcceleration * 0.25f;
    }

private void CarSteering()
    {
        float speed = vehicleBody != null ? vehicleBody.linearVelocity.magnitude * 3.6f : 0f;
        float speedFactor = Mathf.Lerp(1f, 0.62f, Mathf.Clamp01(speed / Mathf.Max(1f, maxSpeedKmh)));
        presentTurnAngle = wheelsTorque * smoothedSteer * speedFactor;
        frontLeftWheelCollider.steerAngle = presentTurnAngle;
        frontRightWheelCollider.steerAngle = presentTurnAngle;
    }

private void SteeringWheels(WheelCollider wc, Transform wt)
    {
        if (wc == null || wt == null) return;
        wc.GetWorldPose(out Vector3 position, out Quaternion rotation);
        wt.position = position;
        wt.rotation = rotation;
    }

public void ApplyBreaks()
    {
        bool brake = Input.GetKey(KeyCode.Space) || mobileBrake;
        float vertical = ReadThrottleInput();
        if (vertical < -0.05f && vehicleBody != null && Vector3.Dot(vehicleBody.linearVelocity, transform.forward) > 1f) brake = true;
        presentBreakForce = brake ? breakingForce : 0f;
        frontLeftWheelCollider.brakeTorque = presentBreakForce;
        frontRightWheelCollider.brakeTorque = presentBreakForce;
        backLeftWheelCollider.brakeTorque = presentBreakForce;
        backRightWheelCollider.brakeTorque = presentBreakForce;
    }
}