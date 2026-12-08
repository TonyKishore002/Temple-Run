#include "TrackManager.h"
#include "RunnerCharacter.h"
#include "Kismet/GameplayStatics.h"

ATrackManager::ATrackManager()
{
	PrimaryActorTick.bCanEverTick = true;
	NextSpawnLocationZ = 0.0f;
}

void ATrackManager::BeginPlay()
{
	Super::BeginPlay();

	PlayerCharacter = Cast<ARunnerCharacter>(UGameplayStatics::GetPlayerCharacter(GetWorld(), 0));

	// Pre-warm Object Pool with 12 segments
	if (TrackSegmentClass)
	{
		FActorSpawnParameters SpawnParams;
		SpawnParams.Owner = this;

		for (int32 i = 0; i < VisibleSegments + 2; ++i)
		{
			AActor* NewSegment = GetWorld()->SpawnActor<AActor>(TrackSegmentClass, FVector(0, 0, -10000), FRotator::ZeroRotator, SpawnParams);
			if (NewSegment)
			{
				NewSegment->SetActorHiddenInGame(true);
				NewSegment->SetActorEnableCollision(false);
				SegmentPool.Push(NewSegment);
			}
		}
	}

	// Spawn initial runway
	for (int32 i = 0; i < VisibleSegments; ++i)
	{
		AActor* Segment = GetPooledSegment();
		if (Segment)
		{
			Segment->SetActorLocation(FVector(NextSpawnLocationZ, 0, 0));
			Segment->SetActorHiddenInGame(false);
			Segment->SetActorEnableCollision(true);
			ActiveSegments.Add(Segment);
			NextSpawnLocationZ += SegmentLength;
		}
	}
}

AActor* ATrackManager::GetPooledSegment()
{
	if (SegmentPool.Num() > 0)
	{
		return SegmentPool.Pop();
	}

	// Fallback instantiation only if pool exhausted
	if (TrackSegmentClass)
	{
		FActorSpawnParameters SpawnParams;
		SpawnParams.Owner = this;
		return GetWorld()->SpawnActor<AActor>(TrackSegmentClass, FVector::ZeroVector, FRotator::ZeroRotator, SpawnParams);
	}

	return nullptr;
}

void ATrackManager::RecycleSegment(AActor* SegmentToRecycle)
{
	if (!SegmentToRecycle) return;

	SegmentToRecycle->SetActorHiddenInGame(true);
	SegmentToRecycle->SetActorEnableCollision(false);
	SegmentToRecycle->SetActorLocation(FVector(0, 0, -10000));
	SegmentPool.Push(SegmentToRecycle);
}

void ATrackManager::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (!PlayerCharacter) return;

	FVector PlayerLoc = PlayerCharacter->GetActorLocation();

	// Spawn ahead
	while (NextSpawnLocationZ < PlayerLoc.X + (VisibleSegments * SegmentLength))
	{
		AActor* Segment = GetPooledSegment();
		if (Segment)
		{
			Segment->SetActorLocation(FVector(NextSpawnLocationZ, 0, 0));
			Segment->SetActorHiddenInGame(false);
			Segment->SetActorEnableCollision(true);
			ActiveSegments.Add(Segment);
			NextSpawnLocationZ += SegmentLength;
		}
	}

	// Recycle segments behind player (Distance Culling & Object Pooling)
	for (int32 i = ActiveSegments.Num() - 1; i >= 0; --i)
	{
		AActor* Seg = ActiveSegments[i];
		if (Seg && Seg->GetActorLocation().X < PlayerLoc.X - (SegmentLength * 1.5f))
		{
			ActiveSegments.RemoveAt(i);
			RecycleSegment(Seg);
		}
	}
}
