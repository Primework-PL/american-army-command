"""Local, explicit instruction extensions for the upstream x86 lifter."""
def install(lift):
    if getattr(lift.Lifter, '_aa_movmskps', False):
        return
    xmm = {getattr(lift, f'X86_REG_XMM{i}'): i for i in range(8)}
    original = lift.Lifter.insn
    def insn(self, instruction, targets):
        if instruction.mnemonic != 'movmskps':
            return original(self, instruction, targets)
        operands = instruction.operands
        if (len(operands) != 2 or operands[0].type != lift.X86_OP_REG
                or operands[0].reg not in lift.R32
                or operands[1].type != lift.X86_OP_REG or operands[1].reg not in xmm):
            raise lift.Unsupported('movmskps operand form')
        source = xmm[operands[1].reg]
        # Extract bits, not numeric comparisons: -0 and negative NaNs count too.
        value = ' | '.join(f'((c->xmm[{source}].u32[{lane}] >> 31) << {lane})' for lane in range(4))
        return [self.wr(operands[0], value)]
    lift.Lifter.insn = insn
    lift.Lifter._aa_movmskps = True


def install_lock_prefix(lift):
    """Guest code runs on one host thread, so a LOCK prefix changes nothing: lift 'lock add' as 'add'."""
    if getattr(lift.Lifter, '_aa_lock_prefix', False):
        return
    original = lift.Lifter.insn
    class Unlocked:
        def __init__(self, inner): self._inner = inner; self.mnemonic = inner.mnemonic[5:]
        def __getattr__(self, name): return getattr(self._inner, name)
    def insn(self, instruction, targets):
        if instruction.mnemonic.startswith('lock '):
            return [f"/* lock prefix: single guest thread */"] + original(self, Unlocked(instruction), targets)
        return original(self, instruction, targets)
    lift.Lifter.insn = insn
    lift.Lifter._aa_lock_prefix = True
