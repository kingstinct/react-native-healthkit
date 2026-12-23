import {
  Button,
  DatePicker,
  Host,
  List,
  Menu,
  Picker,
  Text,
  Toggle,
  VStack,
} from '@expo/ui/swift-ui'
import {
  buttonStyle,
  frame,
  pickerStyle,
  tag,
} from '@expo/ui/swift-ui/modifiers'
import {
  ComparisonPredicateOperator,
  queryQuantitySamplesWithAnchor,
} from '@kingstinct/react-native-healthkit'
import { QuantityTypes } from '@kingstinct/react-native-healthkit/modules'
import type { QuantitySample } from '@kingstinct/react-native-healthkit/types/QuantitySample'
import type { QuantityTypeIdentifier } from '@kingstinct/react-native-healthkit/types/QuantityTypeIdentifier'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { QueryInfo } from '@/components/QueryInfo'
import { ListItem } from '@/components/SwiftListItem'
import { AllQuantityTypeIdentifierInApp } from '@/constants/AllUsedIdentifiersInApp'
import { transformQuantityIdentifierToName } from '@/utils/transformQuantityIdentifierToName'

const PICKER_OPTIONS: ['Descending', 'Ascending', 'Anchor'] = [
  'Descending',
  'Ascending',
  'Anchor',
]

export default function QuantitiesScreen() {
  const [quantitySamples, setQuantitySamples] = useState<
    readonly QuantitySample[]
  >([])

  console.log('samples', JSON.stringify(quantitySamples, null, 2))

  const [fromDate, setFromDate] = useState<Date>(
    new Date(Date.now() - 1000 * 60 * 60 * 24 * 30 * 6),
  )
  const [toDate, setToDate] = useState<Date>(new Date())
  const [includeUserEntered, setIncludeUserEntered] = useState(true)

  const [selectedQuantityType, setSelectedQuantityType] =
    useState<QuantityTypeIdentifier>(
      'HKQuantityTypeIdentifierActiveEnergyBurned',
    )

  const [selectedOption, setSelectedOption] =
    useState<(typeof PICKER_OPTIONS)[number]>('Descending')

  const [anchor, setAnchor] = useState<string | undefined>(undefined)

  const [queryTime, setQueryTime] = useState<number>()

  const queryQuantitySamples = useCallback(async () => {
    const startedAt = Date.now()
    if (selectedOption === 'Anchor') {
      queryQuantitySamplesWithAnchor(selectedQuantityType, {
        filter: {
          date: {
            startDate: fromDate,
            endDate: toDate,
          },
        },
        limit: 20,
        anchor: anchor,
      })
        .then((result) => {
          setQuantitySamples(result.samples)
          setAnchor(result.newAnchor)
          setQueryTime(Date.now() - startedAt)
        })
        .catch((error) => {
          console.error('Error querying quantity samples with anchor:', error)
        })
    } else {
      setAnchor(undefined)

      const userEnteredFilters =
        includeUserEntered === false
          ? {
              metadata: {
                withMetadataKey: 'HKWasUserEntered',
                operatorType: ComparisonPredicateOperator.equalTo,
                value: true,
              },
            }
          : {}

      const samples = await QuantityTypes.queryQuantitySamples(
        selectedQuantityType,
        {
          filter: {
            date: {
              startDate: fromDate,
              endDate: toDate,
            },
            ...userEnteredFilters,
          },
          ascending: selectedOption === 'Ascending',
          limit: 20,
        },
      )
      setQueryTime(Date.now() - startedAt)

      setQuantitySamples(samples)
    }
  }, [
    selectedQuantityType,
    selectedOption,
    fromDate,
    toDate,
    anchor,
    includeUserEntered,
  ])

  useEffect(() => {
    queryQuantitySamples()
  }, [queryQuantitySamples])

  return (
    <View style={{ flex: 1 }}>
      <Host style={{ flex: 1 }}>
        <VStack spacing={6}>
          <DatePicker
            onDateChange={setFromDate}
            displayedComponents={['date', 'hourAndMinute']}
            selection={fromDate}
            modifiers={[frame({ height: 100 })]}
            title="From"
          />
          <DatePicker
            onDateChange={setToDate}
            displayedComponents={['date', 'hourAndMinute']}
            selection={toDate}
            title="To"
          />

          <Picker
            selection={selectedOption}
            onSelectionChange={setSelectedOption}
            modifiers={[pickerStyle('segmented')]}
          >
            {PICKER_OPTIONS.map((option) => (
              <Text key={option} modifiers={[tag(option)]}>
                {option}
              </Text>
            ))}
          </Picker>

          <QueryInfo
            queryTime={queryTime}
            anchor={anchor}
            onFetchMore={queryQuantitySamples}
          />
          <Menu
            label={transformQuantityIdentifierToName(selectedQuantityType)}
            modifiers={[buttonStyle('bordered')]}
          >
            {AllQuantityTypeIdentifierInApp.map((quantityType) => (
              <Button
                key={quantityType}
                label={transformQuantityIdentifierToName(quantityType)}
                systemImage={
                  quantityType === selectedQuantityType
                    ? 'checkmark.circle'
                    : undefined
                }
                onPress={() => {
                  setSelectedQuantityType(quantityType)
                }}
              />
            ))}
          </Menu>

          <Toggle
            isOn={includeUserEntered}
            onIsOnChange={setIncludeUserEntered}
            label="Include user entered"
          />

          <List>
            {quantitySamples.map((item) => {
              const quantityStr = item.quantity
                ? `${Math.round(item.quantity * 100) / 100} ${item.unit}`
                : 'Unknown Quantity'
              return (
                <ListItem
                  key={item.uuid}
                  title={quantityStr}
                  subtitle={item.startDate.toLocaleString()}
                />
              )
            })}
            <View style={{ height: 100 }} />
          </List>
        </VStack>
      </Host>
    </View>
  )
}
