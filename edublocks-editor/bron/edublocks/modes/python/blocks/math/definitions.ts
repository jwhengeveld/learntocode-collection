const mathColor: string = "#1B173D";

export default function getDefinitions(): void {
	Blockly.Blocks["arithmetic"] = {
		init: function(): void {
			this.appendValueInput("value_1")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(new Blockly.FieldDropdown([["+","+"], ["-","-"], ["/","/"], ["%","%"], ["*","*"], ["**","**"], ["//","//"]]), "operator");
			this.appendValueInput("value_2")
				.setCheck(null);
			this.setInputsInline(true);
			this.setOutput(true);
			this.setColour(mathColor);
		}
	};
  
	Blockly.Blocks["round"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("round(");
			this.appendValueInput("parameters")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_acos"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.acos(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_acosh"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.acosh(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_asin"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.asin(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_asinh"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.asinh(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_atan"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.atan(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_atan2"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.atan2(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_atanh"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.atanh(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_ceil"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.ceil(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_cos"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.cos(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_cosh"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.cosh(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_degrees"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.degrees(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_exp"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.exp(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_fabs"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.fabs(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_factorial"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.factorial(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_floor"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.floor(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_hypot"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.hypot(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_log"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.log(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_log10"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.log10(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_pow"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.pow(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_radians"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.radians(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_sin"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.sin(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_sinh"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.sinh(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_st"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.sqrt(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_tan"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.tan(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_tanh"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.tanh(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_trunc"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.trunc(");
			this.appendValueInput("text")
				.setCheck(null);
			this.appendDummyInput()
				.appendField(")");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};

	Blockly.Blocks["math_pi"] = {
		init: function(): void {
			this.appendDummyInput()
				.appendField("math.pi");
			this.setInputsInline(true);
			this.setOutput(true, null);
			this.setColour(mathColor);
		}
	};
}
