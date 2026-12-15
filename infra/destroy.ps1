param(
  [string]$Profile = "team",
  [string]$StackName = "au-compass-dev"
)

$ErrorActionPreference = "Stop"
Write-Host "Running end-of-hackathon cleanup for stack '$StackName' in ap-south-1..."
$env:AWS_PROFILE = $Profile
sam delete --stack-name $StackName --region ap-south-1 --no-prompts
