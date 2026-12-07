// SOAP FeeService: CalculateFee(creditHours, international, scholarshipPercent)
// Rules:
//   creditHours        1..21          (otherwise SOAP Fault "InvalidCreditHours")
//   scholarshipPercent 0..100         (otherwise SOAP Fault "InvalidScholarship")
//   rate per credit    1500 EGP local, 2500 EGP international
//   registration fee   500 EGP flat, never discounted
//   tuition  = creditHours * rate
//   discount = tuition * scholarshipPercent / 100
//   total    = tuition - discount + 500

function fault(code, text) {
  return {
    Fault: {
      faultcode: `soap:Client.${code}`,
      faultstring: text,
      statusCode: 500,
    },
  };
}

function toBool(v) {
  return v === true || v === 'true' || v === '1' || v === 1;
}

const feeService = {
  FeeService: {
    FeePort: {
      CalculateFee(args) {
        const credits = Number(args.creditHours);
        const scholarship = Number(args.scholarshipPercent ?? 0);
        const international = toBool(args.international);

        if (!Number.isInteger(credits) || credits < 1 || credits > 21) {
          throw fault('InvalidCreditHours', 'creditHours must be a whole number between 1 and 21');
        }
        if (!Number.isInteger(scholarship) || scholarship < 0 || scholarship > 100) {
          throw fault('InvalidScholarship', 'scholarshipPercent must be a whole number between 0 and 100');
        }
        const rate = international ? 2500 : 1500;
        const tuition = credits * rate;
        const discount = Math.round((tuition * scholarship) / 100);
        return {
          ratePerCredit: rate,
          tuition,
          discount,
          registrationFee: 500,
          totalFee: tuition - discount + 500,
          currency: 'EGP',
        };
      },
    },
  },
};

module.exports = { feeService };
