import re

sleep_path = r'c:\Users\rswar\Downloads\Humanity Founders\aurora-health\app\sleep.tsx'
with open(sleep_path, 'r', encoding='utf-8') as f:
    sleep_content = f.read()

old_ui = """              <View className="flex-row items-center mt-6 bg-white/5 px-4 py-2 rounded-full border border-white/10">
                <View className={`w-2 h-2 rounded-full mr-2 ${consistencyScore >= 70 ? 'bg-green-400' : 'bg-primary/60'}`} />
                <Text className="text-white font-semibold">Consistency Score: {consistencyScore}%</Text>
              </View>
            </View>"""

new_ui = """              <View className="flex-row items-center mt-6 bg-white/5 px-4 py-2 rounded-full border border-white/10">
                <View className={`w-2 h-2 rounded-full mr-2 ${consistencyScore >= 70 ? 'bg-green-400' : 'bg-primary/60'}`} />
                <Text className="text-white font-semibold">Consistency Score: {consistencyScore}%</Text>
              </View>
              
              <View className="flex-row items-center mt-3 bg-primary/10 px-5 py-2 rounded-full border border-primary/20 shadow-lg">
                <Ionicons name="time" size={16} color="#BB86FC" style={{ marginRight: 6 }} />
                <Text className="text-primary font-bold tracking-wide">TARGET: {userProfile?.bedTime || '10:30 PM'} - {userProfile?.wakeUpTime || '06:30 AM'}</Text>
              </View>
            </View>"""

sleep_content = sleep_content.replace(old_ui, new_ui)

with open(sleep_path, 'w', encoding='utf-8') as f:
    f.write(sleep_content)

print("Added premium target badge.")
