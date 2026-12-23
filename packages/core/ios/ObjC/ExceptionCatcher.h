#import <Foundation/Foundation.h>
#import <HealthKit/HealthKit.h>

/// Objective-C exception helpers for the Swift wrappers in Exceptions.swift.
///
/// FOUNDATION_EXTERN gives them C linkage: they are implemented in
/// Objective-C++, and Swift without C++ interop looks for unmangled symbols.
FOUNDATION_EXTERN HKUnit * _Nullable HKUnitFromStringCatchingExceptions(NSString * _Nonnull unitString, NSError * _Nullable * _Nullable outError);
FOUNDATION_EXTERN BOOL RunBlockCatchingObjCExceptions(void (NS_NOESCAPE ^_Nonnull block)(void), NSError * _Nullable * _Nullable outError);

/// HealthKit authorization calls made from Objective-C, so the @try sits
/// directly above HealthKit. Wrapping a Swift closure with
/// RunBlockCatchingObjCExceptions leaves Swift frames between the @try and the
/// throw; an exception unwinding through them can trap (EXC_BREAKPOINT) before
/// the @catch runs. Return NO and fill outError if HealthKit raised. The
/// completion may still fire after a raise.
FOUNDATION_EXTERN BOOL HKGetRequestStatusForAuthorizationCatchingExceptions(HKHealthStore * _Nonnull store,
                                                                            NSSet<HKSampleType *> * _Nonnull toShare,
                                                                            NSSet<HKObjectType *> * _Nonnull toRead,
                                                                            void (^_Nonnull completion)(HKAuthorizationRequestStatus status, NSError * _Nullable error),
                                                                            NSError * _Nullable * _Nullable outError);
FOUNDATION_EXTERN BOOL HKRequestAuthorizationCatchingExceptions(HKHealthStore * _Nonnull store,
                                                                NSSet<HKSampleType *> * _Nonnull toShare,
                                                                NSSet<HKObjectType *> * _Nonnull toRead,
                                                                void (^_Nonnull completion)(BOOL success, NSError * _Nullable error),
                                                                NSError * _Nullable * _Nullable outError);
