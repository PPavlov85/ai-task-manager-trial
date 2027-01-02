import { createApiClient } from './api-client.mjs';
import { createCalculatorController } from './controller.mjs';

const elements = {
  form: document.getElementById('calculator-form'),
  firstInput: document.getElementById('number1'),
  secondInput: document.getElementById('number2'),
  operationSelect: document.getElementById('operation'),
  result: document.getElementById('result'),
};

createCalculatorController(elements, createApiClient()).start();
