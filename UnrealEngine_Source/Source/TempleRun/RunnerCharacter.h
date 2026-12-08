#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "InputActionValue.h"
#include "RunnerCharacter.generated.h"

class UCameraComponent;
class USpringArmComponent;
class UNiagaraComponent;
class UInputMappingContext;
class UInputAction;

UENUM(BlueprintType)
enum class ERunnerState : uint8
{
	Running UMETA(DisplayName = "Running"),
	Jumping UMETA(DisplayName = "Jumping"),
	Sliding UMETA(DisplayName = "Sliding"),
	Stumbling UMETA(DisplayName = "Stumbling"),
	Dead UMETA(DisplayName = "Dead")
};

UCLASS()
class TEMPLERUN_API ARunnerCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ARunnerCharacter();

	virtual void Tick(float DeltaTime) override;
	virtual void SetupPlayerInputComponent(class UInputComponent* PlayerInputComponent) override;

	// Lane Navigation
	UFUNCTION(BlueprintCallable, Category = "Runner|Movement")
	void MoveLeft();

	UFUNCTION(BlueprintCallable, Category = "Runner|Movement")
	void MoveRight();

	UFUNCTION(BlueprintCallable, Category = "Runner|Movement")
	void CustomJump();

	UFUNCTION(BlueprintCallable, Category = "Runner|Movement")
	void CustomSlide();

	UFUNCTION(BlueprintCallable, Category = "Runner|Movement")
	void Stumble();

	UFUNCTION(BlueprintCallable, Category = "Runner|Movement")
	void Die();

	// Power-up triggers
	UFUNCTION(BlueprintCallable, Category = "Runner|PowerUps")
	void ActivateShield();

	UFUNCTION(BlueprintCallable, Category = "Runner|PowerUps")
	void ActivateBoost(float Duration);

	UFUNCTION(BlueprintCallable, Category = "Runner|PowerUps")
	void ActivateMagnet(float Duration);

	// Getters
	UFUNCTION(BlueprintPure, Category = "Runner|State")
	ERunnerState GetRunnerState() const { return CurrentState; }

	UFUNCTION(BlueprintPure, Category = "Runner|State")
	float GetCurrentSpeed() const { return CurrentForwardSpeed; }

protected:
	virtual void BeginPlay() override;

	// Components
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
	USpringArmComponent* CameraBoom;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
	UCameraComponent* FollowCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "VFX")
	UNiagaraComponent* ShieldVFX;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "VFX")
	UNiagaraComponent* SpeedLinesVFX;

	// Enhanced Input
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input")
	UInputMappingContext* RunnerMappingContext;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input")
	UInputAction* MoveLeftAction;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input")
	UInputAction* MoveRightAction;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input")
	UInputAction* JumpAction;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Input")
	UInputAction* SlideAction;

	// Speed & Movement Configuration
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Runner|Config")
	float LaneWidth = 320.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Runner|Config")
	float BaseForwardSpeed = 2200.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Runner|Config")
	float MaxForwardSpeed = 4800.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Runner|Config")
	float LaneSwitchSpeed = 16.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Runner|Config")
	float SlideDuration = 0.75f;

	// State Variables
	int32 CurrentLane = 0; // -1: Left, 0: Center, 1: Right
	float TargetX = 0.0f;
	float CurrentForwardSpeed;
	ERunnerState CurrentState;

	float SlideTimer = 0.0f;
	float StumbleTimer = 0.0f;
	float DefaultCapsuleHalfHeight;
	float SlideCapsuleHalfHeight = 44.0f;

	// Power-up states
	bool bHasShield = false;
	bool bIsBoosted = false;
	float BoostTimer = 0.0f;
	bool bIsMagnetActive = false;
	float MagnetTimer = 0.0f;
};
