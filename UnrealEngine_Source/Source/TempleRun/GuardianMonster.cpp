#include "GuardianMonster.h"
#include "RunnerCharacter.h"
#include "Kismet/GameplayStatics.h"

AGuardianMonster::AGuardianMonster()
{
	PrimaryActorTick.bCanEverTick = true;
	BaseDistanceBehind = 1100.0f;
	DangerDistanceBehind = 420.0f;
	TargetDistanceBehind = BaseDistanceBehind;
	CurrentDistanceBehind = BaseDistanceBehind;
}

void AGuardianMonster::BeginPlay()
{
	Super::BeginPlay();
	TargetPlayer = Cast<ARunnerCharacter>(UGameplayStatics::GetPlayerCharacter(GetWorld(), 0));
}

void AGuardianMonster::SurgeForward()
{
	TargetDistanceBehind = DangerDistanceBehind;
}

void AGuardianMonster::FallBack()
{
	TargetDistanceBehind = BaseDistanceBehind * 1.35f;
}

void AGuardianMonster::CatchPlayer()
{
	TargetDistanceBehind = 150.0f;
}

void AGuardianMonster::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (!TargetPlayer)
	{
		TargetPlayer = Cast<ARunnerCharacter>(UGameplayStatics::GetPlayerCharacter(GetWorld(), 0));
		if (!TargetPlayer) return;
	}

	CurrentDistanceBehind = FMath::FInterpTo(CurrentDistanceBehind, TargetDistanceBehind, DeltaTime, 2.5f);

	FVector PlayerLoc = TargetPlayer->GetActorLocation();
	FVector TargetMonsterLoc = PlayerLoc - (TargetPlayer->GetActorForwardVector() * CurrentDistanceBehind);
	
	// Follow lateral lane smoothly
	float NewY = FMath::FInterpTo(GetActorLocation().Y, PlayerLoc.Y, DeltaTime, 4.0f);
	SetActorLocation(FVector(TargetMonsterLoc.X, NewY, PlayerLoc.Z));
}
