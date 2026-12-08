#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "RunnerGameMode.generated.h"

UCLASS()
class TEMPLERUN_API ARunnerGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ARunnerGameMode();

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaTime) override;

	UFUNCTION(BlueprintCallable, Category = "GameMode")
	void AddCoins(int32 Amount);

	UFUNCTION(BlueprintCallable, Category = "GameMode")
	void GameOver();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "GameMode")
	int32 CurrentScore = 0;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "GameMode")
	int32 RunCoins = 0;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "GameMode")
	float DistanceTraveled = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "GameMode")
	float ScoreMultiplier = 1.0f;
};
