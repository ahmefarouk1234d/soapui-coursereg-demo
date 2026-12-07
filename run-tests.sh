#!/usr/bin/env bash
# Runs the whole SoapUI project from the command line and builds an HTML report.
# Needs: SoapUI 5.7 or newer installed, the SUT running (cd sut && npm start).
# Set SOAPUI_HOME if SoapUI is not in the default place, e.g.
#   export SOAPUI_HOME="$HOME/SmartBear/SoapUI-5.10.1"
# Extra arguments go to testrunner, e.g.  ./run-tests.sh -s"5 - SOAP fee service (WSDL)"
set -u
cd "$(dirname "$0")"

SOAPUI_HOME="${SOAPUI_HOME:-$HOME/SmartBear/SoapUI-5.10.1}"
RUNNER="$SOAPUI_HOME/bin/testrunner.sh"
if [ ! -x "$RUNNER" ]; then
  echo "testrunner.sh not found at $RUNNER - set SOAPUI_HOME to your SoapUI folder." >&2
  exit 2
fi

rm -rf reports && mkdir -p reports
#  -r  print a summary   -j  write JUnit XML   -f  output folder
"$RUNNER" -r -j -f "$PWD/reports" "$@" "$PWD/soapui/CourseReg-soapui-project.xml"
status=$?

node scripts/junit-report.js reports
exit $status
