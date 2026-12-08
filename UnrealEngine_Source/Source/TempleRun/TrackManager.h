#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TrackManager.generated.h"

UCLASS()
class TEMPLERUN_API ATrackManager : public AActor
{
	GENERATED_BODY()
	
public:	
	ATrackManager();
	virtual void Tick(float DeltaTime) override;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Track|Config")
	TSubclassOf<AActor> TrackSegmentClass;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Track|Config")
	int32 VisibleSegments = 10; // Optimized from 14 to 10 for distance culling

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Track|Config")
	float SegmentLength = 2400.0f; // 24m in UE units

	UFUNCTION(BlueprintCallable, Category = "Track|Pooling")
	AActor* GetPooledSegment();

	UFUNCTION(BlueprintCallable, Category = "Track|Pooling")
	void RecycleSegment(AActor* SegmentToRecycle);

protected:
	virtual void BeginPlay() override;

private:
	// Object Pool to prevent GC hitches during endless gameplay
	UPROPERTY()
	TArray<AActor*> SegmentPool;

	UPROPERTY()
	TArray<AActor*> ActiveSegments;

	float NextSpawnLocationZ;
	class ARunnerCharacter* PlayerCharacter;
};
