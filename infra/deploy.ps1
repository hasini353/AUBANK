param(
  [string]$Profile = "team",
  [string]$Environment = "dev"
)

$ErrorActionPreference = "Stop"
Write-Host "Deploying AU Compass ($Environment) to ap-south-1 using AWS SSO profile '$Profile'..."
$env:AWS_PROFILE = $Profile
sam validate --template-file "$PSScriptRoot\template.yaml"
sam build --template-file "$PSScriptRoot\template.yaml"
sam deploy --config-file "$PSScriptRoot\samconfig.toml" --parameter-overrides "EnvironmentName=$Environment"
