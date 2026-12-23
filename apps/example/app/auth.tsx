import {
  Button,
  Host,
  HStack,
  ProgressView,
  Text,
  VStack,
} from '@expo/ui/swift-ui'
import { bold, buttonStyle } from '@expo/ui/swift-ui/modifiers'
import {
  getRequestStatusForAuthorization,
  requestAuthorization,
} from '@kingstinct/react-native-healthkit'
import { AuthorizationRequestStatus } from '@kingstinct/react-native-healthkit/types/Auth'
import { router } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import {
  AllObjectTypesInApp,
  AllSampleTypesInApp,
} from '@/constants/AllUsedIdentifiersInApp'
import {
  clearLaunchCommand,
  readLaunchCommand,
} from '@/contracts/launchCommand'
import { initSubscriptions } from '@/state/subscriptionEvents'
import { enumKeyLookup } from '@/utils/enumKeyLookup'

const authEnumLookup = enumKeyLookup(AuthorizationRequestStatus)

export default function AuthScreen() {
  const launchCommand = readLaunchCommand()

  const requestAuth = useCallback(async () => {
    try {
      const res = await requestAuthorization({
        toRead: AllObjectTypesInApp,
        toShare: AllSampleTypesInApp,
      })
      initSubscriptions()
      alert(`response: ${res}`)

      if (launchCommand?.route === 'contracts') {
        clearLaunchCommand()
        router.replace({
          pathname: '/contracts',
          params: {
            autorun: launchCommand.autorun,
            scenario: launchCommand.scenario,
            iterations: launchCommand.iterations?.toString(),
          },
        })
        return
      }

      router.replace('/')
    } catch (error) {
      console.error('Error requesting authorization:', error)
    }
  }, [launchCommand])

  const [status, setStatus] = useState<AuthorizationRequestStatus | null>(null)

  useEffect(() => {
    const updateStatus = async () => {
      try {
        const status = await getRequestStatusForAuthorization({
          toShare: AllSampleTypesInApp,
          toRead: AllObjectTypesInApp,
        })
        setStatus(status)
      } catch (error) {
        setStatus(AuthorizationRequestStatus.unknown)
        const err = error as Error
        if ('message' in err) {
          alert(err.message)
        } else {
          alert(error)
        }
      }
    }

    // Check the authorization status when the component mounts
    updateStatus()
  }, [])

  useEffect(() => {
    if (status === AuthorizationRequestStatus.unnecessary) {
      if (launchCommand?.route === 'contracts') {
        clearLaunchCommand()
        router.replace({
          pathname: '/contracts',
          params: {
            autorun: launchCommand.autorun,
            scenario: launchCommand.scenario,
            iterations: launchCommand.iterations?.toString(),
          },
        })
      }
      return
    }

    if (
      status === AuthorizationRequestStatus.shouldRequest &&
      launchCommand?.route === 'contracts'
    ) {
      void requestAuth()
    }
  }, [launchCommand, requestAuth, status])

  return (
    <Host style={{ paddingTop: 40 }}>
      <VStack>
        <HStack spacing={32}>
          {status ? (
            <Text modifiers={[bold()]}>{authEnumLookup[status] as string}</Text>
          ) : (
            <ProgressView />
          )}
        </HStack>
        <HStack spacing={32}>
          <Button
            onPress={requestAuth}
            label="Request Permissions"
            modifiers={[buttonStyle('borderedProminent')]}
          />
        </HStack>
      </VStack>
    </Host>
  )
}
