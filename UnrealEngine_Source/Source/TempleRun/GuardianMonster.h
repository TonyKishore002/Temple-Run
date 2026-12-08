#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "GuardianMonster.generated.h"

class UNiagaraSystem;
class USoundCue;

UCLASS()
class TEMPLERUN_API AGuardianMonster : public ACharacter
{
	GENERATED_BODY()

public:
	AGuardianMonster();

	virtual void Tick(float DeltaTime) override;

	UFUNCTION(BlueprintCallable, Category = "Guardian|AI")
	void SurgeForward();

	UFUNCTION(BlueprintCallable, Category = "Guardian|AI")
	void FallBack();

	UFUNCTION(BlueprintCallable, Category = "Guardian|AI")
	void CatchPlayer();

protected:
	virtual void BeginPlay() override;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Guardian|Config")
	float BaseDistanceBehind = 1100.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Guardian|Config")
	float DangerDistanceBehind = 420.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Guardian|VFX")
	UNiagaraSystem* FootstepShockwaveVFX;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Guardian|Audio")
	USoundCue* RoarSoundCue;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Guardian|Audio")
	USoundCue* StompSoundCue;

private:
	float TargetDistanceBehind;
	float CurrentDistanceBehind;
	class ARunnerCharacter* TargetPlayer;
};
