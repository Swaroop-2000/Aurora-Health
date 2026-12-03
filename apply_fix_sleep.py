import re

sleep_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\app\sleep.tsx'
with open(sleep_path, 'r', encoding='utf-8') as f:
    sleep_content = f.read()

old_logic = """                onPress={() => {
                  if (userProfile) {
                    updateUserProfile({ ...userProfile, bedTime: newBedTime, wakeUpTime: newWakeTime });
                  }
                  setIsEditScheduleModalVisible(false);
                }}"""

new_logic = """                onPress={() => {
                  updateUserProfile({ ...(userProfile || {} as any), bedTime: newBedTime, wakeUpTime: newWakeTime });
                  setIsEditScheduleModalVisible(false);
                }}"""

if old_logic in sleep_content:
    sleep_content = sleep_content.replace(old_logic, new_logic)
    with open(sleep_path, 'w', encoding='utf-8') as f:
        f.write(sleep_content)
    print("SUCCESS: Updated onPress logic")
else:
    print("ERROR: Could not find onPress logic")
