import re

file_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\context\GlobalContext.tsx'
with open(file_path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
in_block = False

for i, line in enumerate(lines):
    if "const hasDinner = meals.some(m => m.type === 'Dinner');" in line:
        # Prepend the missing stuff
        new_lines.append("  useEffect(() => {\n")
        new_lines.append("    if (!currentUser) return;\n")
        new_lines.append("    const currentHour = new Date().getHours();\n")
        new_lines.append("    const todayStr = getLocalDateString();\n")
        new_lines.append("    let addedAny = false;\n")
        new_lines.append("    const newNotifs = [...persistedNotifications];\n")
        new_lines.append("    \n")
        new_lines.append("    const addNotif = (notif: Omit<AppNotification, 'timestamp'>) => {\n")
        new_lines.append("      if (!newNotifs.some(n => n.id === notif.id)) {\n")
        new_lines.append("        newNotifs.push({ ...notif, timestamp: Date.now() });\n")
        new_lines.append("        addedAny = true;\n")
        new_lines.append("      }\n")
        new_lines.append("    };\n")
        new_lines.append("    \n")
        new_lines.append("    const getPhrase = (phrases: string[]) => phrases[Math.floor(Math.random() * phrases.length)];\n")
        new_lines.append("    \n")
        new_lines.append("    const hasLunch = meals.some(m => m.type === 'Lunch');\n")
        in_block = True

    if in_block:
        if line.startswith("// "):
            new_lines.append(line[3:])
        else:
            new_lines.append(line)
        
        if "}, [hydrationAmount, sleepLogs, habits, meals, healthMemories, dailyGoal, currentUser, persistedNotifications, currentStreaks, achievements]);" in line:
            in_block = False
    else:
        new_lines.append(line)

with open(file_path, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)
print("Uncommented properly")
