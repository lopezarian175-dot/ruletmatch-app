import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'

export const isAndroid = Capacitor.getPlatform() === 'android'
export const isWeb = Capacitor.getPlatform() === 'web'
export const isNative = Capacitor.isNativePlatform()

// Inicializar plugins nativos
export const initNativePlugins = async () => {
  if (!isNative) return

  try {
    await StatusBar.setStyle({ style: Style.Dark })
    await StatusBar.setBackgroundColor({ color: '#08080E' })
    await SplashScreen.hide()
  } catch (e) {
    console.warn('Native plugin init error:', e)
  }
}

// Vibración en match 💘
export const vibrateMatch = async () => {
  if (!isNative) return
  try {
    await Haptics.impact({ style: ImpactStyle.Heavy })
    await new Promise(r => setTimeout(r, 100))
    await Haptics.impact({ style: ImpactStyle.Medium })
  } catch (e) {}
}

// Vibración suave en like
export const vibrateLike = async () => {
  if (!isNative) return
  try {
    await Haptics.impact({ style: ImpactStyle.Light })
  } catch (e) {}
}
