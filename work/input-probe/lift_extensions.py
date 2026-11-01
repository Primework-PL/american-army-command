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


# MinGW ___chkstk / _alloca probe: 51 89 e1 83 c1 08 3d 00 10 00 00 ... 89 e0 89 cc 8b 08 8b 40 04 ff e0
# It probes the pages, moves ESP down by EAX and returns with "jmp eax" instead of "ret". Lifted as a callee that
# jumps would re-enter the caller's tail as a separate function, so the call is replaced by its net effect.
ALLOCA_PROBE_PREFIX = bytes.fromhex('5189e183c1083d00100000')
def install_alloca_probe(lift):
    if getattr(lift.Lifter, '_aa_alloca_probe', False):
        return
    original = lift.Lifter.insn
    def insn(self, instruction, targets):
        if instruction.mnemonic == 'call' and instruction.operands and instruction.operands[0].type == lift.X86_OP_IMM:
            t = instruction.operands[0].imm & 0xffffffff
            if self.in_text(t):
                off = t - self.TVA
                if self.TDATA[off:off + len(ALLOCA_PROBE_PREFIX)] == ALLOCA_PROBE_PREFIX:
                    ret = (instruction.address + instruction.size) & 0xffffffff
                    return [f"/* call ___chkstk (alloca probe): ESP -= EAX, EAX = return address */",
                            f"c->esp = c->esp - c->eax; c->eax = 0x{ret:x}u;"]
        return original(self, instruction, targets)
    lift.Lifter.insn = insn
    lift.Lifter._aa_alloca_probe = True
