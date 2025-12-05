export function useTouchControls(inputManagerRef) {
  function startMobileAction(action) {
    if (inputManagerRef.value) {
      inputManagerRef.value.startMobileAction(action)
    }
  }

  function stopMobileAction() {
    if (inputManagerRef.value) {
      inputManagerRef.value.stopMobileAction()
    }
  }

  return {
    startMobileAction,
    stopMobileAction
  }
}
