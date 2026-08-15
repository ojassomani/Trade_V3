# PowerShell script to test Windows file paths for TradeV1
Write-Host "Testing Windows file paths for TradeV1..." -ForegroundColor Green
Write-Host ""

# Define the paths to check
$basePaths = @(
    "E:\TradeV1\Stratergy\Combined_Dashboard",
    "E:\TradeV1\Combined_Dashboard", 
    "E:\TradeV1\Backend\media",
    "E:\Stratergy\Trade_V1\Stratergy\Combined_Dashboard",
    "E:\Desktop\Stratergy\Trade_V1\Stratergy\Combined_Dashboard",
    "E:\Trade_V1\Stratergy\Combined_Dashboard"
)

Write-Host "Checking primary paths:" -ForegroundColor Yellow
foreach ($path in $basePaths) {
    if (Test-Path $path) {
        Write-Host "✓ Found: $path" -ForegroundColor Green
        
        # If it's a Combined_Dashboard folder, list the date folders
        if ($path -match "Combined_Dashboard$") {
            $dateFolders = Get-ChildItem $path -Directory | Where-Object { $_.Name -match "^\d{4}-\d{2}-\d{2}$" } | Sort-Object Name -Descending
            if ($dateFolders.Count -gt 0) {
                Write-Host "  Latest date folder: $($dateFolders[0].Name)" -ForegroundColor Cyan
                
                # Check for dashboard files in the latest folder
                $latestPath = Join-Path $path $dateFolders[0].Name
                $dashboardFiles = @(
                    "trigger_combined_dashboard.csv",
                    "no_trigger_combined_dashboard.csv"
                )
                
                foreach ($file in $dashboardFiles) {
                    $filePath = Join-Path $latestPath $file
                    if (Test-Path $filePath) {
                        $fileSize = (Get-Item $filePath).Length
                        Write-Host "    ✓ $file ($(($fileSize/1KB).ToString('F1')) KB)" -ForegroundColor Green
                    } else {
                        Write-Host "    ✗ $file not found" -ForegroundColor Red
                    }
                }
            } else {
                Write-Host "  No date folders found" -ForegroundColor Red
            }
        }
        
        # If it's a media folder, list the files
        if ($path -match "media$") {
            $mediaFiles = Get-ChildItem $path -File
            foreach ($file in $mediaFiles) {
                $fileSize = ($file.Length/1KB).ToString('F1')
                Write-Host "    ✓ $($file.Name) (${fileSize} KB)" -ForegroundColor Green
            }
        }
        
    } else {
        Write-Host "✗ Not found: $path" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "Summary:" -ForegroundColor Yellow
Write-Host "The Django backend will automatically detect and use the first available path."
Write-Host "Make sure your data files are in one of the checked locations."

Write-Host ""
Write-Host "Press any key to continue..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
