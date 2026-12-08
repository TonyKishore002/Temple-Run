#include "RunnerCharacter.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/CapsuleComponent.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "NiagaraComponent.h"

ARunnerCharacter::ARunnerCharacter()
{
	PrimaryActorTick.bCanEverTick = true;

	// Don't rotate character with camera
	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;

	// Movement config
	GetCharacterMovement()->bOrientRotationToMovement = false;
	GetCharacterMovement()->RotationRate = FRotator(0.0f, 720.0f, 0.0f);
	GetCharacterMovement()->GravityScale = 3.2f;
	GetCharacterMovement()->AirControl = 0.4f;
	GetCharacterMovement()->JumpZVelocity = 1200.0f;
	GetCharacterMovement()->GroundFriction = 3.0f;

	// Camera Boom
	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = 680.0f;
	CameraBoom->SetRelativeRotation(FRotator(-18.0f, 0.0f, 0.0f));
	CameraBoom->bUsePawnControlRotation = false;
	CameraBoom->bDoCollisionTest = false;

	// Follow Camera
	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;

	// Niagara Shield
	ShieldVFX = CreateDefaultSubobject<UNiagaraComponent>(TEXT("ShieldVFX"));
	ShieldVFX->SetupAttachment(RootComponent);
	ShieldVFX->bAutoActivate = false;

	// Niagara Speed Lines
	SpeedLinesVFX = CreateDefaultSubobject<UNiagaraComponent>(TEXT("SpeedLinesVFX"));
	SpeedLinesVFX->SetupAttachment(FollowCamera);
	SpeedLinesVFX->bAutoActivate = false;

	CurrentForwardSpeed = BaseForwardSpeed;
	CurrentState = ERunnerState::Running;
}

void ARunnerCharacter::BeginPlay()
{
	Super::BeginPlay();

	DefaultCapsuleHalfHeight = GetCapsuleComponent()->GetUnscaledCapsuleHalfHeight();

	// Add Enhanced Input Context
	if (APlayerController* PlayerController = Cast<APlayerController>(GetController()))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Subsystem = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PlayerController->GetLocalPlayer()))
		{
			if (RunnerMappingContext)
			{
				Subsystem->AddMappingContext(RunnerMappingContext, 0);
			}
		}
	}
}

void ARunnerCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);

	if (UEnhancedInputComponent* EnhancedInputComponent = Cast<UEnhancedInputComponent>(PlayerInputComponent))
	{
		EnhancedInputComponent->BindAction(MoveLeftAction, ETriggerEvent::Started, this, &ARunnerCharacter::MoveLeft);
		EnhancedInputComponent->BindAction(MoveRightAction, ETriggerEvent::Started, this, &ARunnerCharacter::MoveRight);
		EnhancedInputComponent->BindAction(JumpAction, ETriggerEvent::Started, this, &ARunnerCharacter::CustomJump);
		EnhancedInputComponent->BindAction(SlideAction, ETriggerEvent::Started, this, &ARunnerCharacter::CustomSlide);
	}
}

void ARunnerCharacter::MoveLeft()
{
	if (CurrentState == ERunnerState::Dead) return;
	if (CurrentLane > -1)
	{
		CurrentLane--;
		TargetX = CurrentLane * LaneWidth;
	}
}

void ARunnerCharacter::MoveRight()
{
	if (CurrentState == ERunnerState::Dead) return;
	if (CurrentLane < 1)
	{
		CurrentLane++;
		TargetX = CurrentLane * LaneWidth;
	}
}

void ARunnerCharacter::CustomJump()
{
	if (CurrentState == ERunnerState::Dead) return;
	if (GetCharacterMovement()->IsMovingOnGround())
	{
		Jump();
		CurrentState = ERunnerState::Jumping;
		SlideTimer = 0.0f;
	}
}

void ARunnerCharacter::CustomSlide()
{
	if (CurrentState == ERunnerState::Dead) return;

	CurrentState = ERunnerState::Sliding;
	SlideTimer = SlideDuration;
	GetCapsuleComponent()->SetCapsuleHalfHeight(SlideCapsuleHalfHeight);
}

void ARunnerCharacter::Stumble()
{
	if (CurrentState == ERunnerState::Dead) return;
	CurrentState = ERunnerState::Stumbling;
	StumbleTimer = 0.8f;
}

void ARunnerCharacter::Die()
{
	CurrentState = ERunnerState::Dead;
	GetCharacterMovement()->DisableMovement();
	GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void ARunnerCharacter::ActivateShield()
{
	bHasShield = true;
	if (ShieldVFX) ShieldVFX->Activate();
}

void ARunnerCharacter::ActivateBoost(float Duration)
{
	bIsBoosted = true;
	BoostTimer = Duration;
	if (SpeedLinesVFX) SpeedLinesVFX->Activate();
}

void ARunnerCharacter::ActivateMagnet(float Duration)
{
	bIsMagnetActive = true;
	MagnetTimer = Duration;
}

void ARunnerCharacter::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (CurrentState == ERunnerState::Dead) return;

	// 1. Forward Constant Motion
	float SpeedMult = bIsBoosted ? 2.2f : 1.0f;
	FVector ForwardDirection = GetActorForwardVector();
	AddMovementInput(ForwardDirection, (CurrentForwardSpeed * SpeedMult) / BaseForwardSpeed);

	// 2. Smooth Lateral Lane Switching
	FVector CurrentLoc = GetActorLocation();
	float NewY = FMath::FInterpTo(CurrentLoc.Y, TargetX, DeltaTime, LaneSwitchSpeed);
	SetActorLocation(FVector(CurrentLoc.X, NewY, CurrentLoc.Z));

	// 3. Slide Timer
	if (CurrentState == ERunnerState::Sliding)
	{
		SlideTimer -= DeltaTime;
		if (SlideTimer <= 0.0f)
		{
			GetCapsuleComponent()->SetCapsuleHalfHeight(DefaultCapsuleHalfHeight);
			CurrentState = ERunnerState::Running;
		}
	}

	// 4. Stumble Timer
	if (CurrentState == ERunnerState::Stumbling)
	{
		StumbleTimer -= DeltaTime;
		if (StumbleTimer <= 0.0f)
		{
			CurrentState = ERunnerState::Running;
		}
	}

	// 5. Landed check
	if (CurrentState == ERunnerState::Jumping && GetCharacterMovement()->IsMovingOnGround())
	{
		CurrentState = ERunnerState::Running;
	}

	// 6. Power-up Timers
	if (bIsBoosted)
	{
		BoostTimer -= DeltaTime;
		if (BoostTimer <= 0.0f)
		{
			bIsBoosted = false;
			if (SpeedLinesVFX) SpeedLinesVFX->Deactivate();
		}
	}

	if (bIsMagnetActive)
	{
		MagnetTimer -= DeltaTime;
		if (MagnetTimer <= 0.0f)
		{
			bIsMagnetActive = false;
		}
	}
}
