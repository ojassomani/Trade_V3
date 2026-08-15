@echo off
echo Testing Windows file paths for TradeV1...
echo.

echo Checking if E:\TradeV1 exists...
if exist "E:\TradeV1" (
    echo ✓ E:\TradeV1 found
    
    echo Checking subdirectories:
    if exist "E:\TradeV1\Stratergy" (
        echo ✓ E:\TradeV1\Stratergy found
        
        if exist "E:\TradeV1\Stratergy\Combined_Dashboard" (
            echo ✓ E:\TradeV1\Stratergy\Combined_Dashboard found
            dir "E:\TradeV1\Stratergy\Combined_Dashboard" /b
        ) else (
            echo ✗ E:\TradeV1\Stratergy\Combined_Dashboard not found
        )
        
        if exist "E:\TradeV1\Stratergy\File" (
            echo ✓ E:\TradeV1\Stratergy\File found
        ) else (
            echo ✗ E:\TradeV1\Stratergy\File not found
        )
    ) else (
        echo ✗ E:\TradeV1\Stratergy not found
    )
    
    if exist "E:\TradeV1\Combined_Dashboard" (
        echo ✓ E:\TradeV1\Combined_Dashboard found
        dir "E:\TradeV1\Combined_Dashboard" /b
    ) else (
        echo ✗ E:\TradeV1\Combined_Dashboard not found
    )
    
    if exist "E:\TradeV1\Backend" (
        echo ✓ E:\TradeV1\Backend found
        
        if exist "E:\TradeV1\Backend\media" (
            echo ✓ E:\TradeV1\Backend\media found
            dir "E:\TradeV1\Backend\media" /b
        ) else (
            echo ✗ E:\TradeV1\Backend\media not found
        )
    ) else (
        echo ✗ E:\TradeV1\Backend not found
    )
    
) else (
    echo ✗ E:\TradeV1 not found
    echo.
    echo Please check if your files are located in:
    echo - E:\TradeV1\Stratergy\Combined_Dashboard
    echo - E:\TradeV1\Stratergy\File
    echo - E:\TradeV1\Backend\media
)

echo.
echo Testing alternative paths...
if exist "E:\Stratergy\Trade_V1" (
    echo ✓ Found alternative path: E:\Stratergy\Trade_V1
) else (
    echo ✗ Alternative path not found: E:\Stratergy\Trade_V1
)

if exist "E:\Trade_V1" (
    echo ✓ Found alternative path: E:\Trade_V1
) else (
    echo ✗ Alternative path not found: E:\Trade_V1
)

echo.
pause
