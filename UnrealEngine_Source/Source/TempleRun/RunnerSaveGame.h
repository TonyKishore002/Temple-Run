#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "RunnerSaveGame.generated.h"

UCLASS()
class TEMPLERUN_API URunnerSaveGame : public USaveGame
{
	GENERATED_BODY()

public:
	UPROPERTY(VisibleAnywhere, Category = "SaveData")
	int32 HighScore = 0;

	UPROPERTY(VisibleAnywhere, Category = "SaveData")
	int32 TotalCoins = 0;

	UPROPERTY(VisibleAnywhere, Category = "SaveData")
	float BestDistance = 0.0f;

	UPROPERTY(VisibleAnywhere, Category = "SaveData")
	FString SelectedCharacter = TEXT("Drake");

	UPROPERTY(VisibleAnywhere, Category = "SaveData")
	TArray<FString> UnlockedCharacters;

	UPROPERTY(VisibleAnywhere, Category = "SaveData")
	TMap<FString, int32> PowerUpLevels;
};
