#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "ObstacleBase.generated.h"

UENUM(BlueprintType)
enum class EObstacleAvoidType : uint8
{
	JumpOver UMETA(DisplayName = "Jump Over"),
	SlideUnder UMETA(DisplayName = "Slide Under"),
	DodgeLane UMETA(DisplayName = "Dodge Lane")
};

UCLASS()
class TEMPLERUN_API AObstacleBase : public AActor
{
	GENERATED_BODY()
	
public:	
	AObstacleBase();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Obstacle")
	EObstacleAvoidType AvoidanceType = EObstacleAvoidType::JumpOver;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	class UBoxComponent* CollisionBox;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	class UStaticMeshComponent* MeshComponent;

	UFUNCTION()
	virtual void OnOverlap(UPrimitiveComponent* OverlappedComponent, AActor* OtherActor, UPrimitiveComponent* OtherComp, int32 OtherBodyIndex, bool bFromSweep, const FHitResult& SweepResult);

protected:
	virtual void BeginPlay() override;
};
