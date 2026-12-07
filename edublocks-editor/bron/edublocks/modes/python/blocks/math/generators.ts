export default function getGenerators(): void {
	Blockly.Python["arithmetic"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const value1: string = Blockly.Python.valueToCode(block, "value_1", 0);
		const operator: string = block.getFieldValue("operator");
		const value2: string = Blockly.Python.valueToCode(block, "value_2", 0);
		const code: string = `${value1} ${operator} ${value2}`;
		return [code, 0];
	};

	Blockly.Python["round"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "parameters", 0);
		const code: string = `round(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_acos"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.acos(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_acosh"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.acosh(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_asin"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.asin(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_asinh"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.asinh(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_atan"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.atan(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_atan2"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.atan2(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_atanh"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.atanh(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_ceil"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.ceil(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_cos"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.cos(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_cosh"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.cosh(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_degrees"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.degrees(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_exp"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.exp(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_fabs"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.fabs(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_factorial"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.factorial(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_floor"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.floor(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_hypot"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.hypot(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_log"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.log(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_log10"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.log10(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_pow"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.pow(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_radians"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.radians(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_sin"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.sin(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_sinh"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.sinh(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_st"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.sqrt(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_tan"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.tan(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_tanh"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.tanh(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_trunc"] = function(block: Blockly.BlockSvg): Array<string | number> {
		const parameters: string = Blockly.Python.valueToCode(block, "text", 0);
		const code: string = `math.trunc(${parameters})`;
		return [code, 0];
	};

	Blockly.Python["math_pi"] = function(): Array<string | number> {
		const code: string = `math.pi`;
		return [code, 0];
	};
}