#include "RunnerGameMode.h"
#include "RunnerCharacter.h"
#include "Kismet/GameplayStatics.h"

ARunnerGameMode::ARunnerGameMode()
{
	PrimaryActorTick.bCanEverTick = true;
	DefaultPawnClass = ARunnerCharacter::StaticClass();
}

void ARunnerGameMode::BeginPlay()
{
	Super::BeginPlay();
	CurrentScore = 0;
	RunCoins = 0;
	DistanceTraveled = 0.0f;
}

void ARunnerGameMode::AddCoins(int32 Amount)
{
	RunCoins += Amount;
	CurrentScore += Amount * 25 * ScoreMultiplier;
}

void ARunnerGameMode::GameOver()
{
	// Trigger Game Over HUD & Save Game records
}

void ARunnerGameMode::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (ARunnerCharacter* Runner = Cast<ARunnerCharacter>(UGameplayStatics::GetPlayerCharacter(GetWorld(), 0)))
	{
		if (Runner->GetRunnerState() != ERunnerState::Dead)
		{
			DistanceTraveled += Runner->GetCurrentSpeed() * DeltaTime / 100.0f; // meters
			CurrentScore += DeltaTime * 10.0f * ScoreMultiplier;
		}
	}
}
