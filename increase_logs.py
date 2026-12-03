import re

sleep_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\app\sleep.tsx'
with open(sleep_path, 'r', encoding='utf-8') as f:
    sleep_content = f.read()

sleep_content = sleep_content.replace('sleepLogs.slice(0, 3).map((log, index)', 'sleepLogs.slice(0, 10).map((log, index)')

with open(sleep_path, 'w', encoding='utf-8') as f:
    f.write(sleep_content)
    print("SUCCESS: Increased log history visibility")
