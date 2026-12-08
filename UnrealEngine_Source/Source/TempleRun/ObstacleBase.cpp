#include "ObstacleBase.h"
#include "Components/BoxComponent.h"
#include "Components/StaticMeshComponent.h"
#include "RunnerCharacter.h"

AObstacleBase::AObstacleBase()
{
	PrimaryActorTick.bCanEverTick = false;

	CollisionBox = CreateDefaultSubobject<UBoxComponent>(TEXT("CollisionBox"));
	RootComponent = CollisionBox;
	CollisionBox->SetCollisionProfileName(TEXT("OverlapAllDynamic"));

	MeshComponent = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("MeshComponent"));
	MeshComponent->SetupAttachment(RootComponent);
}

void AObstacleBase::BeginPlay()
{
	Super::BeginPlay();
	CollisionBox->OnComponentBeginOverlap.AddDynamic(this, &AObstacleBase::OnOverlap);
}

void AObstacleBase::OnOverlap(UPrimitiveComponent* OverlappedComponent, AActor* OtherActor, UPrimitiveComponent* OtherComp, int32 OtherBodyIndex, bool bFromSweep, const FHitResult& SweepResult)
{
	if (ARunnerCharacter* Runner = Cast<ARunnerCharacter>(OtherActor))
	{
		ERunnerState State = Runner->GetRunnerState();

		if (AvoidanceType == EObstacleAvoidType::JumpOver && State == ERunnerState::Jumping)
		{
			// Cleared successfully!
			return;
		}

		if (AvoidanceType == EObstacleAvoidType::SlideUnder && State == ERunnerState::Sliding)
		{
			// Slid under successfully!
			return;
		}

		// Collision failure
		Runner->Die();
	}
}
