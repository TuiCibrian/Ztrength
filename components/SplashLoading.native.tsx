import { useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';

import { BootProgressBar } from '@/components/BootProgressBar';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { darkColors } from '@/theme.tokens';

const SPLASH_SIZE = 240;
const SPLASH_BACKGROUND = '#0a0a0a';
const SPLASH_IMAGE = require('@/assets/splash-logo.png');

export function SplashLoading() {
  useKeepScreenAwake('splash-loading');
  const [imageReady, setImageReady] = useState(false);

  return (
    <View
      style={{
        flex: 1,
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: SPLASH_BACKGROUND,
      }}
    >
      <View style={{ width: SPLASH_SIZE, height: SPLASH_SIZE }}>
        <Image
          source={SPLASH_IMAGE}
          style={{ width: SPLASH_SIZE, height: SPLASH_SIZE }}
          resizeMode="contain"
          fadeDuration={0}
          onLoadEnd={() => setImageReady(true)}
        />
        {imageReady ? (
          <ActivityIndicator
            size="small"
            color={darkColors.brandPrimary}
            style={{ position: 'absolute', top: SPLASH_SIZE, alignSelf: 'center' }}
          />
        ) : null}
      </View>
      <BootProgressBar palette={darkColors} />
    </View>
  );
}
