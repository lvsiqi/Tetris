export function useTouchControls(inputManagerRef) {
  function startMobileAction(action) {
    if (inputManagerRef.value) {
      inputManagerRef.value.startMobileAction(action)
    }
  }

  function stopMobileAction(action) {
    if (inputManagerRef.value) {
      inputManagerRef.value.stopMobileAction(action)
    }
  }

  return {
    startMobileAction,
    stopMobileAction
  }
}
