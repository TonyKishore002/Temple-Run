#include "CoinCollectible.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "NiagaraFunctionLibrary.h"
#include "Kismet/GameplayStatics.h"
#include "RunnerCharacter.h"

ACoinCollectible::ACoinCollectible()
{
	PrimaryActorTick.bCanEverTick = true;

	SphereCollision = CreateDefaultSubobject<USphereComponent>(TEXT("SphereCollision"));
	RootComponent = SphereCollision;
	SphereCollision->SetSphereRadius(60.0f);
	SphereCollision->SetCollisionProfileName(TEXT("OverlapAllDynamic"));

	MeshComponent = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("MeshComponent"));
	MeshComponent->SetupAttachment(RootComponent);
}

void ACoinCollectible::BeginPlay()
{
	Super::BeginPlay();
	SphereCollision->OnComponentBeginOverlap.AddDynamic(this, &ACoinCollectible::OnOverlap);
}

void ACoinCollectible::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	// Continuous spin
	AddActorLocalRotation(FRotator(0.0f, 180.0f * DeltaTime, 0.0f));

	if (bIsMagnetized && MagnetTarget)
	{
		FVector CurrentLoc = GetActorLocation();
		FVector TargetLoc = MagnetTarget->GetActorLocation();
		SetActorLocation(FMath::VInterpTo(CurrentLoc, TargetLoc, DeltaTime, 12.0f));
	}
}

void ACoinCollectible::OnOverlap(UPrimitiveComponent* OverlappedComponent, AActor* OtherActor, UPrimitiveComponent* OtherComp, int32 OtherBodyIndex, bool bFromSweep, const FHitResult& SweepResult)
{
	if (ARunnerCharacter* Runner = Cast<ARunnerCharacter>(OtherActor))
	{
		if (PickupNiagaraVFX)
		{
			UNiagaraFunctionLibrary::SpawnSystemAtLocation(GetWorld(), PickupNiagaraVFX, GetActorLocation());
		}

		if (PickupSound)
		{
			UGameplayStatics::PlaySoundAtLocation(this, PickupSound, GetActorLocation());
		}

		Destroy();
	}
}
