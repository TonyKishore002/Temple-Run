#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "CoinCollectible.generated.h"

class USphereComponent;
class UStaticMeshComponent;
class UNiagaraSystem;
class USoundCue;

UCLASS()
class TEMPLERUN_API ACoinCollectible : public AActor
{
	GENERATED_BODY()
	
public:	
	ACoinCollectible();
	virtual void Tick(float DeltaTime) override;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	USphereComponent* SphereCollision;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components")
	UStaticMeshComponent* MeshComponent;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Coin|Config")
	int32 CoinValue = 1;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Coin|VFX")
	UNiagaraSystem* PickupNiagaraVFX;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Coin|Audio")
	USoundCue* PickupSound;

	UFUNCTION()
	void OnOverlap(UPrimitiveComponent* OverlappedComponent, AActor* OtherActor, UPrimitiveComponent* OtherComp, int32 OtherBodyIndex, bool bFromSweep, const FHitResult& SweepResult);

protected:
	virtual void BeginPlay() override;

private:
	bool bIsMagnetized = false;
	AActor* MagnetTarget = nullptr;
};
